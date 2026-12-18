/** Google Apps Script backend. Deploy as a web app running as the owner. */
const TABLES = {
  Users: ['id','username','passwordHash','salt','name','role','groupId','scopeGroupIds','active','createdAt'],
  Groups: ['id','name','active'],
  Members: ['id','name','groupId','username','phone','active'],
  Attendance: ['date','memberId','present','note','updatedBy','updatedAt'],
  Transactions: ['id','date','type','amount','description','groupId','createdBy','createdAt'],
  RegistrationRequests: ['id','username','passwordHash','salt','name','phone','groupId','status','createdAt','reviewedBy','reviewedAt'],
  Settings: ['key','value']
};
const ROLE_RULES = {
  GIA_TRUONG: {allGroups:true,viewFunds:true,manageGroups:true,manageUsers:true,editMembers:'all'},
  LIEN_DOAN_TRUONG: {allGroups:true,viewFunds:true,editMembers:'all',editAttendance:'all'},
  LIEN_DOAN_PHO: {allGroups:true,viewFunds:true,editMembers:'assigned',editAttendance:'assigned'},
  THU_KY: {allGroups:true,editMembers:'all'},
  THU_QUY: {allGroups:true,viewFunds:true,editFunds:true},
  TRUONG_DOAN: {editMembers:'own',editAttendance:'own'},
  DOAN_PHO: {editMembers:'own',editAttendance:'own'},
  THANH_VIEN: {}
};
const ROLES = Object.keys(ROLE_RULES);

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Gia đình Phật tử · Điểm danh & quỹ')
    .addMetaTag('viewport','width=device-width, initial-scale=1');
}
function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }
function now_() { return new Date().toISOString(); }
function id_() { return Utilities.getUuid(); }
function book_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('Ứng dụng chưa được khởi tạo. Chạy setupApp trong Apps Script.');
  return SpreadsheetApp.openById(id);
}
function sheet_(name) { const s=book_().getSheetByName(name); if(!s) throw new Error('Thiếu sheet '+name); return s; }
function rows_(name) {
  const s=sheet_(name), values=s.getDataRange().getValues(), headers=TABLES[name];
  return values.slice(1).map((r,i)=>({r,row:i+2})).filter(x=>x.r.some(v=>v!==''))
    .map(x=>Object.fromEntries(headers.map((h,j)=>[h, x.r[j] instanceof Date ? Utilities.formatDate(x.r[j],Session.getScriptTimeZone(),h==='date'?'yyyy-MM-dd':"yyyy-MM-dd'T'HH:mm:ss") : x.r[j]]).concat([['_row',x.row]])));
}
function append_(name,obj) { sheet_(name).appendRow(TABLES[name].map(k=>obj[k]===undefined?'':obj[k])); }
function update_(name,row,obj) { sheet_(name).getRange(row,1,1,TABLES[name].length).setValues([TABLES[name].map(k=>obj[k]===undefined?'':obj[k])]); }
function clean_(v,max) { return String(v===undefined?'':v).trim().slice(0,max||200); }
function safeCell_(v,max) { const s=clean_(v,max); return /^[=+\-@]/.test(s)?"'"+s:s; }
function hash_(password,salt) {
  const pepper=PropertiesService.getScriptProperties().getProperty('PASSWORD_PEPPER');
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,salt+String(password)+pepper);
  return Utilities.base64Encode(bytes);
}
function publicUser_(u) { return {id:u.id,name:u.name,username:u.username,role:u.role,groupId:u.groupId}; }
function auth_(token) {
  const id=CacheService.getScriptCache().get('session:'+clean_(token,120));
  if(!id) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  const u=rows_('Users').find(x=>x.id===id && x.active===true);
  if(!u) throw new Error('Tài khoản không còn quyền truy cập.');
  if(u.role!=='GIA_TRUONG') requireFamilySetup_();
  return u;
}
function rule_(u) { return ROLE_RULES[u.role]||{}; }
function requirePermission_(u,key) { if(rule_(u)[key]!==true) throw new Error('Bạn không có quyền thực hiện thao tác này.'); }
function scopeIds_(u) { return String(u.scopeGroupIds||'').split(',').map(x=>x.trim()).filter(Boolean); }
function visibleGroup_(u,groupId) { return rule_(u).allGroups===true||u.groupId===groupId; }
function canEditGroup_(u,key,groupId) {
  const scope=rule_(u)[key];
  return scope==='all'||(scope==='own'&&u.groupId===groupId)||(scope==='assigned'&&scopeIds_(u).includes(groupId));
}
function permissions_(u,groups) {
  const rule=rule_(u);
  return {viewFunds:rule.viewFunds===true,editFunds:rule.editFunds===true,manageGroups:rule.manageGroups===true,manageUsers:rule.manageUsers===true,
    attendanceGroupIds:groups.filter(g=>canEditGroup_(u,'editAttendance',g.id)).map(g=>g.id),
    memberGroupIds:groups.filter(g=>canEditGroup_(u,'editMembers',g.id)).map(g=>g.id)};
}
function family_() {
  const name=String(rows_('Settings').find(s=>s.key==='familyName')?.value||'');
  return {name,configured:!!name};
}
function requireFamilySetup_() { if(!family_().configured) throw new Error('Gia trưởng cần thiết lập gia đình và các đoàn trước.'); }

/** Run once from the Apps Script editor. Copy the one-time credentials from the log. */
function setupApp() {
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('SHEET_ID')) throw new Error('Ứng dụng đã được khởi tạo.');
  const ss=SpreadsheetApp.create('Gia đình Phật tử - Điểm danh và quỹ');
  Object.keys(TABLES).forEach((name,i)=>{
    const sh=i===0?ss.getSheets()[0]:ss.insertSheet(name);
    sh.setName(name); sh.getRange(1,1,1,TABLES[name].length).setValues([TABLES[name]]);
    sh.setFrozenRows(1); sh.getRange(1,1,1,TABLES[name].length).setFontWeight('bold').setBackground('#dcefe0');
    const dateColumn=TABLES[name].indexOf('date')+1;
    if(dateColumn) sh.getRange(2,dateColumn,sh.getMaxRows()-1,1).setNumberFormat('@');
  });
  props.setProperties({SHEET_ID:ss.getId(),PASSWORD_PEPPER:id_()},true);
  const salt=id_(), password=id_().replace(/-/g,'').slice(0,20);
  append_('Users',{id:id_(),username:'admin',passwordHash:hash_(password,salt),salt,name:'Gia trưởng',role:'GIA_TRUONG',groupId:'',scopeGroupIds:'',active:true,createdAt:now_()});
  const result={sheetUrl:ss.getUrl(),username:'admin',temporaryPassword:password};
  console.log(JSON.stringify(result));
  return result;
}
function setupFamily(token,data) {
  const u=auth_(token);
  if(u.role!=='GIA_TRUONG') throw new Error('Chỉ Gia trưởng được thiết lập ban đầu.');
  const name=safeCell_(data.familyName,120),rawNames=data.groupNames;
  if(!name||!Array.isArray(rawNames)||rawNames.length<1||rawNames.length>20) throw new Error('Nhập tên gia đình và từ 1 đến 20 đoàn.');
  const groupNames=rawNames.map(x=>safeCell_(x,100));
  if(groupNames.some(x=>!x)||new Set(groupNames.map(x=>x.toLocaleLowerCase('vi'))).size!==groupNames.length) throw new Error('Tên đoàn không được trống hoặc trùng nhau.');
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if(family_().configured||rows_('Groups').length) throw new Error('Gia đình đã được thiết lập.');
    groupNames.forEach(groupName=>append_('Groups',{id:id_(),name:groupName,active:true}));
    append_('Settings',{key:'familyName',value:name});
  } finally { lock.releaseLock(); }
  return true;
}
function listRegistrationGroups() {
  requireFamilySetup_();
  return rows_('Groups').filter(g=>g.active===true).map(g=>({id:g.id,name:g.name}));
}
function register(data) {
  requireFamilySetup_();
  const username=clean_(data.username,80).toLowerCase(), name=safeCell_(data.name,120);
  const phone=safeCell_(data.phone,30), groupId=clean_(data.groupId,100), password=String(data.password||'');
  if(!/^[a-z0-9._-]{3,80}$/.test(username)||!name||password.length<10||password.length>200) throw new Error('Thông tin đăng ký không hợp lệ; mật khẩu cần 10–200 ký tự.');
  const cache=CacheService.getScriptCache(), rateKey='register:'+username;
  if(cache.get(rateKey)) throw new Error('Vui lòng đợi ít phút trước khi gửi lại.');
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if(!rows_('Groups').some(g=>g.id===groupId&&g.active===true)) throw new Error('Đoàn không hợp lệ.');
    if(rows_('Users').some(u=>u.username===username)||rows_('RegistrationRequests').some(r=>r.username===username&&r.status==='pending')) throw new Error('Tên đăng nhập đã được dùng hoặc đang chờ duyệt.');
    const salt=id_();
    append_('RegistrationRequests',{id:id_(),username,passwordHash:hash_(password,salt),salt,name,phone,groupId,status:'pending',createdAt:now_(),reviewedBy:'',reviewedAt:''});
    cache.put(rateKey,'1',300);
  } finally { lock.releaseLock(); }
  return true;
}
function reviewRegistration(token,requestId,decision,groupId) {
  requireFamilySetup_();
  const u=auth_(token); requirePermission_(u,'manageUsers');
  if(!['approve','reject'].includes(decision)) throw new Error('Quyết định không hợp lệ.');
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const request=rows_('RegistrationRequests').find(r=>r.id===requestId&&r.status==='pending');
    if(!request) throw new Error('Đơn đăng ký không còn chờ duyệt.');
    if(decision==='approve') {
      const selectedGroup=clean_(groupId,100);
      if(!rows_('Groups').some(g=>g.id===selectedGroup&&g.active===true)) throw new Error('Đoàn không hợp lệ.');
      if(rows_('Users').some(x=>x.username===request.username)) throw new Error('Tên đăng nhập đã tồn tại.');
      append_('Users',{id:id_(),username:request.username,passwordHash:request.passwordHash,salt:request.salt,name:request.name,role:'THANH_VIEN',groupId:selectedGroup,scopeGroupIds:'',active:true,createdAt:now_()});
      append_('Members',{id:id_(),name:request.name,groupId:selectedGroup,username:request.username,phone:request.phone,active:true});
    }
    request.status=decision==='approve'?'approved':'rejected';
    request.reviewedBy=u.id; request.reviewedAt=now_();
    update_('RegistrationRequests',request._row,request);
  } finally { lock.releaseLock(); }
  return true;
}
function login(username,password) {
  const key=clean_(username,80).toLowerCase(), pass=String(password||'');
  if(!key||!pass) throw new Error('Nhập tên đăng nhập và mật khẩu.');
  const cache=CacheService.getScriptCache(), attemptKey='failed:'+key;
  const failures=Number(cache.get(attemptKey)||0);
  if(failures>=5) throw new Error('Tài khoản tạm khóa 15 phút do đăng nhập sai nhiều lần.');
  const u=rows_('Users').find(x=>x.username===key&&x.active===true);
  if(!u||hash_(pass,u.salt)!==u.passwordHash) { cache.put(attemptKey,String(failures+1),900); throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.'); }
  if(u.role!=='GIA_TRUONG') requireFamilySetup_();
  cache.remove(attemptKey);
  const token=id_()+id_();
  cache.put('session:'+token,u.id,21600);
  return {token,user:publicUser_(u)};
}
function logout(token) { CacheService.getScriptCache().remove('session:'+clean_(token,120)); return true; }
function getData(token,date) {
  const u=auth_(token), day=clean_(date,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Ngày không hợp lệ.');
  const groups=rows_('Groups').filter(g=>g.active===true && visibleGroup_(u,g.id)).map(g=>({id:g.id,name:g.name}));
  const ids=new Set(groups.map(g=>g.id));
  const members=rows_('Members').filter(m=>m.active===true&&ids.has(m.groupId)).map(m=>({id:m.id,name:m.name,groupId:m.groupId,username:m.username,phone:canEditGroup_(u,'editMembers',m.groupId)?m.phone:''}));
  const memberIds=new Set(members.map(m=>m.id));
  const attendance=rows_('Attendance').filter(a=>a.date===day&&memberIds.has(a.memberId)).map(a=>({memberId:a.memberId,present:a.present===true,note:a.note}));
  const transactions=rule_(u).viewFunds===true?rows_('Transactions').map(t=>({id:t.id,date:t.date,type:t.type,amount:Number(t.amount),description:t.description,groupId:t.groupId})):[];
  const registrationRequests=u.role==='GIA_TRUONG'?rows_('RegistrationRequests').filter(r=>r.status==='pending').map(r=>({id:r.id,username:r.username,name:r.name,phone:r.phone,groupId:r.groupId,createdAt:r.createdAt})):[];
  return {user:publicUser_(u),family:family_(),permissions:permissions_(u,groups),sheetUrl:u.role==='GIA_TRUONG'?book_().getUrl():'',groups,members,attendance,transactions,registrationRequests};
}
function saveAttendance(token,date,memberId,present,note) {
  requireFamilySetup_();
  const u=auth_(token);
  const day=clean_(date,10), member=rows_('Members').find(m=>m.id===memberId&&m.active===true);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!member) throw new Error('Dữ liệu điểm danh không hợp lệ.');
  if(!canEditGroup_(u,'editAttendance',member.groupId)) throw new Error('Bạn không có quyền điểm danh đoàn này.');
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const old=rows_('Attendance').find(a=>a.date===day&&a.memberId===memberId);
    const record={date:day,memberId,present:present===true,note:safeCell_(note,300),updatedBy:u.id,updatedAt:now_()};
    if(old) update_('Attendance',old._row,record); else append_('Attendance',record);
  } finally { lock.releaseLock(); }
  return true;
}
function saveGroup(token,data) {
  requireFamilySetup_();
  const u=auth_(token); requirePermission_(u,'manageGroups');
  const name=safeCell_(data.name,100); if(!name) throw new Error('Nhập tên đoàn.');
  const item={id:id_(),name,active:true}; append_('Groups',item); return item;
}
function saveMember(token,data) {
  requireFamilySetup_();
  const u=auth_(token);
  const groupId=clean_(data.groupId,100), name=safeCell_(data.name,120);
  if(!name||!rows_('Groups').some(g=>g.id===groupId&&g.active===true)) throw new Error('Tên hoặc đoàn không hợp lệ.');
  if(!canEditGroup_(u,'editMembers',groupId)) throw new Error('Bạn không có quyền sửa hồ sơ đoàn này.');
  const item={id:id_(),name,groupId,username:'',phone:safeCell_(data.phone,30),active:true}; append_('Members',item); return item;
}
function updateMember(token,data) {
  requireFamilySetup_();
  const u=auth_(token), id=clean_(data.id,100), groupId=clean_(data.groupId,100), name=safeCell_(data.name,120);
  const member=rows_('Members').find(m=>m.id===id&&m.active===true);
  if(!member||!name||!rows_('Groups').some(g=>g.id===groupId&&g.active===true)) throw new Error('Hồ sơ thành viên không hợp lệ.');
  if(!canEditGroup_(u,'editMembers',member.groupId)||!canEditGroup_(u,'editMembers',groupId)) throw new Error('Bạn không có quyền sửa hồ sơ đoàn này.');
  if(groupId!==member.groupId&&!['GIA_TRUONG','LIEN_DOAN_TRUONG','THU_KY'].includes(u.role)) throw new Error('Bạn không có quyền chuyển đoàn.');
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try { update_('Members',member._row,{id:member.id,name,groupId,username:member.username,phone:safeCell_(data.phone,30),active:true}); }
  finally { lock.releaseLock(); }
  return true;
}
function saveTransaction(token,data) {
  requireFamilySetup_();
  const u=auth_(token); requirePermission_(u,'editFunds');
  const amount=Number(data.amount),type=clean_(data.type,10),date=clean_(data.date,10),description=safeCell_(data.description,200),groupId=clean_(data.groupId,100);
  if(!Number.isSafeInteger(amount)||amount<=0||!['thu','chi'].includes(type)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!description) throw new Error('Giao dịch không hợp lệ.');
  if(groupId&&!rows_('Groups').some(g=>g.id===groupId&&g.active===true)) throw new Error('Đoàn không hợp lệ.');
  const item={id:id_(),date,type,amount,description,groupId,createdBy:u.id,createdAt:now_()}; append_('Transactions',item); return item;
}
function saveUser(token,data) {
  requireFamilySetup_();
  const u=auth_(token); requirePermission_(u,'manageUsers');
  const username=clean_(data.username,80).toLowerCase(),name=safeCell_(data.name,120),role=clean_(data.role,30),groupId=clean_(data.groupId,100),password=String(data.password||'');
  if(!/^[a-z0-9._-]{3,80}$/.test(username)||!name||!ROLES.includes(role)||password.length<10) throw new Error('Tài khoản không hợp lệ; mật khẩu cần ít nhất 10 ký tự.');
  if(rows_('Users').some(x=>x.username===username)) throw new Error('Tên đăng nhập đã tồn tại.');
  if(['TRUONG_DOAN','DOAN_PHO','THANH_VIEN'].includes(role)&&!rows_('Groups').some(g=>g.id===groupId&&g.active===true)) throw new Error('Vai trò này cần chọn một đoàn.');
  const scopeGroupIds=String(data.scopeGroupIds||'').split(',').map(x=>x.trim()).filter(Boolean);
  const validGroupIds=new Set(rows_('Groups').filter(g=>g.active===true).map(g=>g.id));
  if(scopeGroupIds.some(id=>!validGroupIds.has(id))) throw new Error('Đoàn được phân công không hợp lệ.');
  const salt=id_(); append_('Users',{id:id_(),username,passwordHash:hash_(password,salt),salt,name,role,groupId:['TRUONG_DOAN','DOAN_PHO','THANH_VIEN'].includes(role)?groupId:'',scopeGroupIds:role==='LIEN_DOAN_PHO'?scopeGroupIds.join(','):'',active:true,createdAt:now_()});
  return true;
}
function changePassword(token,currentPassword,newPassword) {
  const u=auth_(token), next=String(newPassword||'');
  if(hash_(String(currentPassword||''),u.salt)!==u.passwordHash) throw new Error('Mật khẩu hiện tại không đúng.');
  if(next.length<10) throw new Error('Mật khẩu mới cần ít nhất 10 ký tự.');
  const salt=id_(); u.salt=salt; u.passwordHash=hash_(next,salt); update_('Users',u._row,u);
  CacheService.getScriptCache().remove('session:'+clean_(token,120));
  return true;
}
