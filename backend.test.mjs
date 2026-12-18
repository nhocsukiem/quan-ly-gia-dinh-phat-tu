import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

function fixture() {
  const cache = new Map();
  const tables = {
    Users: [],
    Groups: [{ id: 'g1', name: 'Đoàn 1', active: true }, { id: 'g2', name: 'Đoàn 2', active: true }],
    Members: [{ id: 'm1', name: 'An', groupId: 'g1', active: true }, { id: 'm2', name: 'Bình', groupId: 'g2', active: true }],
    Attendance: [], Transactions: [], RegistrationRequests: [], Settings: [{ key: 'familyName', value: 'Đức Vân' }]
  };
  const context = vm.createContext({
    console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'test-pepper' }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k), put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      computeDigest: (_algorithm, value) => [...crypto.createHash('sha256').update(value).digest()],
      base64Encode: bytes => Buffer.from(bytes).toString('base64'),
      DigestAlgorithm: { SHA_256: 'SHA_256' }
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }
  });
  vm.runInContext(fs.readFileSync(new URL('./Code.gs', import.meta.url), 'utf8'), context);
  context.rows_ = name => tables[name].map((row, i) => ({ ...row, _row: i + 2 }));
  context.append_ = (name, row) => tables[name].push({ ...row });
  context.update_ = (name, row, value) => { tables[name][row - 2] = { ...value }; };
  context.book_ = () => ({ getUrl: () => 'https://docs.google.com/spreadsheets/d/test-sheet/edit' });
  for (const [username, role, groupId, scopeGroupIds] of [['admin', 'GIA_TRUONG', '', ''], ['lead', 'LIEN_DOAN_TRUONG', '', ''], ['vice', 'LIEN_DOAN_PHO', '', 'g1'], ['groupLead', 'TRUONG_DOAN', 'g1', ''], ['deputy', 'DOAN_PHO', 'g1', ''], ['cash', 'THU_QUY', '', ''], ['secretary', 'THU_KY', '', ''], ['member', 'THANH_VIEN', 'g1', '']]) {
    tables.Users.push({ id: username, username, name: username, role, groupId, scopeGroupIds, salt: 'salt', passwordHash: context.hash_('password123', 'salt'), active: true });
  }
  return { context, tables };
}

test('login rejects a wrong password and all data calls require a session', () => {
  const { context } = fixture();
  assert.throws(() => context.login('admin', 'wrong'), /không đúng/);
  assert.throws(() => context.getData('bad', '2026-12-17'), /hết hạn/);
});

test('five failed logins temporarily block the account', () => {
  const { context } = fixture();
  for (let i = 0; i < 5; i++) assert.throws(() => context.login('admin', 'wrong'), /không đúng/);
  assert.throws(() => context.login('admin', 'password123'), /tạm khóa/);
});

test('member sees only their group and cannot write attendance or funds', () => {
  const { context } = fixture();
  const { token } = context.login('member', 'password123');
  const data = context.getData(token, '2026-12-17');
  assert.equal(data.sheetUrl, '');
  assert.deepEqual(data.groups.map(x => x.id), ['g1']);
  assert.deepEqual(data.members.map(x => x.id), ['m1']);
  assert.equal(data.transactions.length, 0);
  assert.throws(() => context.saveAttendance(token, '2026-12-17', 'm1', true, ''), /không có quyền/);
  assert.throws(() => context.saveTransaction(token, { date: '2026-12-17', type: 'thu', amount: 100, description: 'Thu' }), /không có quyền/);
});

test('Liên đoàn trưởng manages attendance across groups, but does not enter the fund ledger', () => {
  const { context, tables } = fixture();
  const { token } = context.login('lead', 'password123');
  context.saveAttendance(token, '2026-12-17', 'm1', true, 'Có mặt');
  assert.equal(tables.Attendance[0].present, true);
  context.saveAttendance(token, '2026-12-17', 'm2', true, '');
  assert.equal(tables.Attendance.length, 2);
  context.saveAttendance(token, '2026-12-17', 'm1', false, 'Bận');
  assert.equal(tables.Attendance[0].present, false);
  assert.throws(() => context.saveTransaction(token, { date: '2026-12-17', type: 'thu', amount: 100, description: 'Thu' }), /không có quyền/);
});

test('Liên đoàn phó reads all groups and edits only assigned groups', () => {
  const { context, tables } = fixture();
  const { token } = context.login('vice', 'password123');
  const data=context.getData(token, '2026-12-17');
  assert.deepEqual(data.groups.map(x => x.id), ['g1', 'g2']);
  assert.deepEqual(data.permissions.attendanceGroupIds, ['g1']);
  assert.deepEqual(data.permissions.memberGroupIds, ['g1']);
  context.saveAttendance(token, '2026-12-17', 'm1', true, '');
  context.saveMember(token, { name: 'Minh', groupId: 'g1', phone: '' });
  assert.equal(tables.Members.at(-1).name, 'Minh');
  assert.throws(() => context.saveAttendance(token, '2026-12-17', 'm2', true, ''), /không có quyền/);
  assert.throws(() => context.saveMember(token, { name: 'Bình', groupId: 'g2', phone: '' }), /không có quyền/);
});

test('Đoàn phó is limited to their own group', () => {
  const { context, tables } = fixture();
  const { token } = context.login('deputy', 'password123');
  context.saveAttendance(token, '2026-12-17', 'm1', true, '');
  context.saveMember(token, { name: 'Minh', groupId: 'g1', phone: '' });
  assert.equal(tables.Members.at(-1).name, 'Minh');
  assert.deepEqual(context.getData(token, '2026-12-17').groups.map(x => x.id), ['g1']);
  assert.throws(() => context.saveAttendance(token, '2026-12-17', 'm2', true, ''), /không có quyền/);
  assert.throws(() => context.saveMember(token, { name: 'Bình', groupId: 'g2', phone: '' }), /không có quyền/);
});

test('Thư ký manages family member records and reports, but not attendance or funds', () => {
  const { context, tables } = fixture();
  const { token } = context.login('secretary', 'password123');
  const data = context.getData(token, '2026-12-17');
  assert.deepEqual(data.groups.map(x => x.id), ['g1', 'g2']);
  assert.deepEqual(data.permissions.memberGroupIds, ['g1', 'g2']);
  assert.deepEqual(data.permissions.attendanceGroupIds, []);
  assert.equal(data.transactions.length, 0);
  assert.throws(() => context.saveAttendance(token, '2026-12-17', 'm1', true, ''), /không có quyền/);
  context.saveMember(token, { name: 'Minh', groupId: 'g1', phone: '' });
  assert.equal(tables.Members.at(-1).name, 'Minh');
  context.updateMember(token, { id: 'm1', name: 'An mới', groupId: 'g2', phone: '' });
  assert.equal(tables.Members[0].groupId, 'g2');
  assert.throws(() => context.saveTransaction(token, { date: '2026-12-17', type: 'thu', amount: 100, description: 'Thu' }), /không có quyền/);
});

test('Gia trưởng controls family roster and accounts but does not make routine fund entries', () => {
  const { context, tables } = fixture();
  const { token } = context.login('admin', 'password123');
  const data = context.getData(token, '2026-12-17');
  assert.equal(data.permissions.manageUsers, true);
  assert.equal(data.sheetUrl, 'https://docs.google.com/spreadsheets/d/test-sheet/edit');
  context.saveGroup(token, { name: 'Đoàn mới' });
  context.saveMember(token, { name: 'Minh', groupId: 'g1', phone: '' });
  context.saveUser(token, { username: 'newleader', name: 'Trưởng', role: 'TRUONG_DOAN', groupId: 'g1', password: 'password123' });
  assert.equal(tables.Groups.at(-1).name, 'Đoàn mới');
  assert.equal(tables.Users.at(-1).role, 'TRUONG_DOAN');
  assert.throws(() => context.saveAttendance(token, '2026-12-17', 'm1', true, ''), /không có quyền/);
  assert.throws(() => context.saveTransaction(token, { date: '2026-12-17', type: 'thu', amount: 100, description: 'Thu' }), /không có quyền/);
});

test('treasurer writes funds but cannot create a group', () => {
  const { context, tables } = fixture();
  const { token } = context.login('cash', 'password123');
  const rights=context.getData(token, '2026-12-17').permissions;
  assert.equal(rights.editFunds,true);
  assert.deepEqual(rights.memberGroupIds,[]);
  context.saveTransaction(token, { date: '2026-12-17', type: 'thu', amount: 100000, description: 'Đóng quỹ', groupId: '' });
  assert.equal(tables.Transactions[0].amount, 100000);
  assert.throws(() => context.saveGroup(token, { name: 'Mới' }), /không có quyền/);
  assert.throws(() => context.saveMember(token, { name: 'Minh', groupId: 'g1', phone: '' }), /không có quyền/);
});

test('registration stays private until Gia trưởng approves it', () => {
  const { context, tables } = fixture();
  assert.deepEqual(context.listRegistrationGroups().map(g => g.id), ['g1', 'g2']);
  context.register({ name: 'Ngọc', username: 'ngoc', password: 'longpassword123', phone: '0901234567', groupId: 'g2' });
  assert.throws(() => context.login('ngoc', 'longpassword123'), /không đúng/);
  assert.equal(tables.RegistrationRequests[0].passwordHash === 'longpassword123', false);
  const adminToken = context.login('admin', 'password123').token;
  const pending = context.getData(adminToken, '2026-12-17').registrationRequests;
  assert.equal(pending.length, 1);
  assert.equal(pending[0].passwordHash, undefined);
  const memberToken = context.login('member', 'password123').token;
  assert.equal(context.getData(memberToken, '2026-12-17').registrationRequests.length, 0);
  assert.throws(() => context.reviewRegistration(memberToken, pending[0].id, 'approve', 'g2'), /không có quyền/);
  context.reviewRegistration(adminToken, pending[0].id, 'approve', 'g2');
  const approved = context.login('ngoc', 'longpassword123');
  assert.equal(context.getData(approved.token, '2026-12-17').user.groupId, 'g2');
  assert.equal(tables.Members.at(-1).username, 'ngoc');
  assert.equal(tables.Members.at(-1).groupId, 'g2');
});

test('rejected registration does not create an account', () => {
  const { context, tables } = fixture();
  context.register({ name: 'Bảo', username: 'bao', password: 'longpassword123', phone: '', groupId: 'g1' });
  const adminToken = context.login('admin', 'password123').token;
  const id = tables.RegistrationRequests[0].id;
  context.reviewRegistration(adminToken, id, 'reject', '');
  assert.throws(() => context.login('bao', 'longpassword123'), /không đúng/);
  assert.equal(context.getData(adminToken, '2026-12-17').registrationRequests.length, 0);
});

test('Gia trưởng sets family name and group count before anyone can use the app', () => {
  const { context, tables } = fixture();
  tables.Settings = []; tables.Groups = []; tables.Members = [];
  const adminToken = context.login('admin', 'password123').token;
  assert.equal(context.getData(adminToken, '2026-12-17').family.configured, false);
  assert.throws(() => context.login('lead', 'password123'), /Gia trưởng cần thiết lập/);
  assert.throws(() => context.listRegistrationGroups(), /Gia trưởng cần thiết lập/);
  assert.throws(() => context.saveGroup(adminToken, { name: 'Sớm' }), /Gia trưởng cần thiết lập/);
  assert.throws(() => context.setupFamily(adminToken, { familyName: 'Đức Vân', groupNames: ['Thiếu Nam', 'thiếu nam'] }), /trùng nhau/);
  assert.equal(tables.Groups.length, 0);
  context.setupFamily(adminToken, { familyName: 'Đức Vân', groupNames: ['Thiếu Nam', 'Thiếu Nữ', 'Oanh Vũ Nam'] });
  assert.equal(context.getData(adminToken, '2026-12-17').family.name, 'Đức Vân');
  assert.deepEqual(tables.Groups.map(g => g.name), ['Thiếu Nam', 'Thiếu Nữ', 'Oanh Vũ Nam']);
  assert.throws(() => context.setupFamily(adminToken, { familyName: 'Khác', groupNames: ['Đoàn A'] }), /đã được thiết lập/);
});
