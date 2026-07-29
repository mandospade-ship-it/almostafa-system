import { CONFIG } from './config.js';

const root = document.querySelector('#root');
const dialog = document.querySelector('#dialog');
const toastEl = document.querySelector('#toast');
const money = n => new Intl.NumberFormat('ar-EG',{style:'currency',currency:'EGP',maximumFractionDigits:2}).format(Number(n||0));
const num = n => new Intl.NumberFormat('ar-EG').format(Number(n||0));
const date = d => new Intl.DateTimeFormat('ar-EG',{year:'numeric',month:'short',day:'numeric'}).format(new Date(d));
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id = () => crypto.randomUUID();

const demo = {
  settings:{brand_name:'AL-MUSTAFA',tagline:'لأعمال السباكة',primary_color:'#278eea',logo_url:''},
  profile:{display_name:'مصطفى عبدالنبي',role:'owner',email:'owner@almustafa.app'},
  products:[
    {id:'p-1',code:'PVC-110-20',name:'كوع PVC 1/2 بوص',unit:'قطعة',sale_price:18.5,stock_on_hand:124,created_at:'2026-07-18'},
    {id:'p-2',code:'BR-034-12',name:'محبس نحاس 3/4 بوص',unit:'قطعة',sale_price:265,stock_on_hand:8,created_at:'2026-07-15'},
    {id:'p-3',code:'PPR-020-04',name:'ماسورة حراري 20 مم',unit:'متر',sale_price:42,stock_on_hand:370,created_at:'2026-07-12'},
    {id:'p-4',code:'TAP-001-19',name:'خلاط مطبخ ستانلس',unit:'قطعة',sale_price:1240,stock_on_hand:15,created_at:'2026-07-10'}
  ],
  invoices:[
    {id:'i-1',invoice_no:'AM-2026-00124',customer_name:'شركة النور للمقاولات',total:3580,status:'finalized',created_at:'2026-07-27'},
    {id:'i-2',invoice_no:'AM-2026-00123',customer_name:'عميل نقدي',total:1240,status:'finalized',created_at:'2026-07-27'},
    {id:'i-3',invoice_no:'AM-2026-00122',customer_name:'أحمد السيد',total:890,status:'draft',created_at:'2026-07-26'}
  ],
  users:[
    {id:'u-1',display_name:'مصطفى عبدالنبي',email:'owner@almustafa.app',role:'owner',is_active:true},
    {id:'u-2',display_name:'محمد شعبان',email:'sales@almustafa.app',role:'seller',is_active:true},
    {id:'u-3',display_name:'أحمد عادل',email:'store@almustafa.app',role:'manager',is_active:true}
  ]
};

const state={
cloud:Boolean(CONFIG.supabaseUrl&&CONFIG.supabaseAnonKey),
supabase:null,
profile:null,
settings:null,
products:[],
invoices:[],
users:[],
active:'dashboard',
invoiceLines:[],
discount:{
 value:0,
 type:'amount'
},
demoMode:false
};
const roleLabel={owner:'المالك',manager:'مدير المخزن',seller:'مبيعات',viewer:'عرض فقط'};
const canManage=()=>['owner','manager'].includes(state.profile?.role);
const canOwner=()=>state.profile?.role==='owner';

function toast(message){toastEl.textContent=message;toastEl.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>toastEl.classList.remove('show'),3300)}
function statusText(){return state.demoMode?'معاينة التصميم':'متصل وآمن'}
function applyBrand(){const s=state.settings||demo.settings;document.documentElement.style.setProperty('--blue',s.primary_color||'#278eea');document.title=(s.brand_name||'AL-MUSTAFA')+' | أعمال السباكة'}
function appData(){return state.settings||demo.settings}

async function boot(){
  if(state.cloud){
    try{const mod=await import('https://esm.sh/@supabase/supabase-js@2');state.supabase=mod.createClient(CONFIG.supabaseUrl,CONFIG.supabaseAnonKey);const {data:{session}}=await state.supabase.auth.getSession();if(session)await enterCloud();else renderLogin()}catch(err){console.error(err);renderLogin('تعذر الاتصال بالخدمة. تأكد من بيانات Supabase والإنترنت.')}
  }else renderLogin();
}

function renderLogin(error=''){
  const s=appData();
  root.innerHTML=`<section class="auth">
    <aside class="auth-visual">
      <div class="brand"><div class="brand-symbol">A</div><div><div class="brand-title">${esc(s.brand_name)}</div><small>${esc(s.tagline)}</small></div></div>
      <div class="visual-copy"><div class="eyebrow">SMART PLUMBING OPERATIONS</div><h1>كل عملية بيع، كل قطعة، تحت سيطرتك.</h1><p>منصة تشغيل متكاملة لأعمال السباكة. فواتير سريعة، مخزون مؤمَّن، وفريق يعمل تحت صلاحياتك أنت فقط.</p></div>
      <div class="feature-row"><span class="feature-pill">◈ تطبيق يُثبّت على الهاتف</span><span class="feature-pill">◈ مستخدمون وصلاحيات</span><span class="feature-pill">◈ أصناف لا تُعدّل</span></div>
    </aside>
    <section class="auth-card-wrap"><form id="loginForm" class="auth-card">
      <h2>مرحبًا بعودتك</h2><p>سجّل دخولك إلى مساحة العمل الخاصة بـ <b>${esc(s.brand_name)}</b>.</p>
      ${error?`<div class="notice">${esc(error)}</div>`:''}
      <div class="field"><label>البريد الإلكتروني</label><input type="email" name="email" autocomplete="email" required placeholder="name@company.com"></div>
      <div class="field"><label>كلمة المرور</label><input type="password" name="password" autocomplete="current-password" required placeholder="••••••••"></div>
      <button class="primary full" type="submit">${state.cloud?'دخول آمن':'يحتاج إعداد الربط أولًا'}</button>
      ${!state.cloud?'<button class="demo-link" type="button" id="preview">شاهد المعاينة التفاعلية للتصميم</button><p class="form-help">هذه معاينة آمنة فقط. لتشغيل التطبيق فعليًا أضف بيانات Supabase في ملف <code>config.js</code> ثم أنشئ حسابات المستخدمين من لوحة المالك.</p>':'<p class="form-help">لا يوجد تسجيل عام. الحسابات يضيفها مالك النظام فقط.</p>'}
    </form></section>
  </section>`;
  document.querySelector('#loginForm').addEventListener('submit',login);
  document.querySelector('#preview')?.addEventListener('click',()=>{state.demoMode=true;hydrateDemo();renderApp();toast('أنت الآن في معاينة التصميم — لا تُحفَظ التغييرات.')});
}

async function login(e){
  e.preventDefault();if(!state.cloud)return;
  const form=new FormData(e.currentTarget);const button=e.currentTarget.querySelector('button[type=submit]');button.disabled=true;button.textContent='جارِ التحقق…';
  const {error}=await state.supabase.auth.signInWithPassword({email:form.get('email'),password:form.get('password')});
  if(error){renderLogin('بيانات الدخول غير صحيحة أو الحساب غير مفعّل.');return}await enterCloud();
}
function hydrateDemo(){state.settings=structuredClone(demo.settings);state.profile=structuredClone(demo.profile);state.products=structuredClone(demo.products);state.invoices=structuredClone(demo.invoices);state.users=structuredClone(demo.users);applyBrand()}
async function enterCloud(){
  const {data:{user}}=await state.supabase.auth.getUser();if(!user){renderLogin();return}
  const {data:profile,error}=await state.supabase.from('profiles').select('*').eq('id',user.id).single();
  if(error||!profile?.is_active){await state.supabase.auth.signOut();renderLogin('هذا الحساب غير مسموح له بالدخول. تواصل مع مالك النظام.');return}
  state.profile=profile;state.demoMode=false;await loadCloud();applyBrand();renderApp();
}
async function loadCloud(){
  const sb=state.supabase;
  const [settings,products,invoices,users]=await Promise.all([
    sb.from('company_settings').select('*').limit(1).maybeSingle(),
    sb.from('products').select('*').order('created_at',{ascending:false}),
    sb.from('invoices').select('id,invoice_no,customer_name,total,status,created_at').order('created_at',{ascending:false}).limit(20),
    canOwner()?sb.from('profiles').select('id,display_name,email,role,is_active').order('created_at',{ascending:true}):Promise.resolve({data:[]})
  ]);
  state.settings=settings.data||demo.settings;state.products=products.data||[];state.invoices=invoices.data||[];state.users=users.data||[];
}

function navItem(key,icon,label){return `<button class="nav-button ${state.active===key?'active':''}" data-nav="${key}"><span class="nav-icon">${icon}</span><span>${label}</span></button>`}
function renderApp(){
  const s=appData(), profile=state.profile;
  root.innerHTML=`<div class="app">
    <aside class="sidebar"><div class="brand"><div class="brand-symbol">${s.logo_url?`<img alt="" src="${esc(s.logo_url)}">`:'A'}</div><div><div class="brand-title">${esc(s.brand_name)}</div><small>${esc(s.tagline)}</small></div></div>
    <nav class="nav">${navItem('dashboard','◫','لوحة القيادة')}${navItem('invoices','▤','الفواتير')}${navItem('products','▧','دليل الأصناف')}${navItem('inventory','◒','حركة المخزون')}${canOwner()?navItem('users','♙','المستخدمون'):''}${canOwner()?navItem('brand','✦','هوية التطبيق'):''}</nav>
    <div class="sidebar-footer"><div class="user-card"><div class="avatar">${esc(profile.display_name?.slice(0,1)||'A')}</div><div><strong>${esc(profile.display_name)}</strong><small>${roleLabel[profile.role]||profile.role}</small></div></div><button class="signout" id="signout">تسجيل الخروج ←</button></div></aside>
    <main class="shell"><header class="topbar"><div><h1>${pageTitle()}</h1><span class="subtitle">${date(new Date())} · ${s.brand_name}</span></div><div class="top-actions"><span class="status ${state.demoMode?'demo':'online'}">● ${statusText()}</span><button class="ghost no-print" id="installBtn">تثبيت التطبيق</button></div></header>
    <div class="page">${dashboardPage()}${invoicesPage()}${productsPage()}${inventoryPage()}${usersPage()}${brandPage()}</div>
    <nav class="mobile-nav">${navItem('dashboard','◫','الرئيسية')}${navItem('invoices','▤','فاتورة')}${navItem('products','▧','الأصناف')}${canOwner()?navItem('users','♙','المزيد'):navItem('inventory','◒','المخزون')}</nav></main></div>`;
  bindApp();renderCurrent();
}
function pageTitle(){return({dashboard:'لوحة القيادة',invoices:'فاتورة مبيعات جديدة',products:'دليل الأصناف الثابت',inventory:'توريد وحركة المخزون',users:'فريق العمل والصلاحيات',brand:'هوية AL-MUSTAFA'})[state.active]}
function section(key,content){return `<section class="page-section ${state.active===key?'active':''}" id="page-${key}">${content}</section>`}
function dashboardPage(){
  const todaySales=state.invoices.filter(i=>i.status==='finalized').reduce((a,i)=>a+Number(i.total||0),0),low=state.products.filter(p=>Number(p.stock_on_hand)<10).length;
  return section('dashboard',`<div class="hero"><div class="eyebrow">AL-MUSTAFA CONTROL CENTER</div><h2>إدارة ذكية. قرارات أسرع.</h2><p>تابع البيع والمخزون وأداء الفريق من مكان واحد، مع سجل محفوظ لا يمكن العبث به.</p><button class="primary no-print" data-go="invoices">إنشاء فاتورة جديدة ←</button></div>
  <div class="metrics"><article class="metric"><div class="metric-top"><span>مبيعات مسجلة</span><span class="metric-icon">⌁</span></div><strong>${money(todaySales)}</strong><small>↑ آخر الفواتير المحفوظة</small></article><article class="metric"><div class="metric-top"><span>أصناف ثابتة</span><span class="metric-icon">▧</span></div><strong>${num(state.products.length)}</strong><small>يمكن تعديلها بعد التسجيل</small></article><article class="metric"><div class="metric-top"><span>تنبيه مخزون</span><span class="metric-icon">◒</span></div><strong>${num(low)}</strong><small class="${low?'low':''}">${low?'تحتاج مراجعة':'المخزون مطمئن'}</small></article><article class="metric"><div class="metric-top"><span>فريق العمل</span><span class="metric-icon">♙</span></div><strong>${num(state.users.length||1)}</strong><small>يعملون بصلاحيات محددة</small></article></div>
  <div class="grid-two"><article class="card"><div class="card-title"><h3>آخر الفواتير</h3><span class="hint">محدّثة لحظيًا</span></div>${invoiceTable(state.invoices.slice(0,5))}</article><article class="card"><div class="card-title"><h3>نشاط النظام</h3><span class="hint">مؤمّن</span></div><div class="activity"><div class="activity-item"><i class="activity-dot"></i><div><b>حساب المالك محمي بصلاحية كاملة</b><span>فقط المالك يستطيع إضافة المستخدمين وتعديل هوية التطبيق.</span></div></div><div class="activity-item"><i class="activity-dot"></i><div><b>الأصناف تُسجّل كسجل دائم</b><span>ويمكن تعديلها في اي وقت؛ التوريد يتم كسجل جديد.</span></div></div><div class="activity-item"><i class="activity-dot"></i><div><b>التطبيق قابل للتثبيت</b><span>ثبّته على هاتف Android أو iPhone من المتصفح.</span></div></div></div></article></div>`);
}
function invoiceTable(invoices){if(!invoices.length)return '<div class="empty">لا توجد فواتير بعد.</div>';return `<div class="table-wrap"><table class="table"><thead><tr><th>رقم الفاتورة</th><th>العميل</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>${invoices.map(i=>`<tr><td><b>${esc(i.invoice_no)}</b></td><td>${esc(i.customer_name||'عميل نقدي')}</td><td>${date(i.created_at)}</td><td><b>${money(i.total)}</b></td><td>${statusBadge(i.status)}</td></tr>`).join('')}</tbody></table></div>`}
function statusBadge(status){const map={finalized:['مكتملة','success'],draft:['مسودة','warning'],cancelled:['ملغاة','muted']};const [label,cls]=map[status]||[status,'info'];return `<span class="badge ${cls}">${label}</span>`}
function invoicesPage(){return section('invoices',`<div class="invoice-layout"><article class="card"><div class="toolbar"><div><h2>فاتورة جديدة</h2><div class="copy">ابحث بالكود أو بالاسم؛ السعر يُؤخذ من سجل الصنف المحمي.</div></div><button class="ghost no-print" id="clearInvoice">مسح الفاتورة</button></div><div class="form-grid"><div class="field"><label>اسم العميل</label><input id="customerName" placeholder="مثال: شركة النور للمقاولات"></div><div class="field"><label>
رقم الهاتف
<span class="no-print">(اختياري)</span>
</label><input id="customerPhone" inputmode="tel" placeholder="01xxxxxxxxx"></div></div><div class="field invoice-search"><label>أضف صنفًا</label><div class="search"><input id="productSearch" autocomplete="off" placeholder="اكتب أول حرف من الاسم أو الكود…"></div><div class="result-list" id="results"></div></div><div class="table-wrap"><table class="table"><thead><tr><th>الصنف</th><th>الكود</th><th>السعر</th><th>الكمية</th><th>الإجمالي</th><th class="no-print"></th></tr></thead><tbody id="invoiceLines"></tbody></table></div></article><aside class="invoice-summary"><h3>ملخص الفاتورة</h3><div class="summary-line"><span>عدد الأصناف</span><strong id="lineCount">0</strong></div><div class="summary-line"><span>الإجمالي الفرعي</span><strong id="subTotal">0 ج.م</strong></div><div class="summary-line">
<span>الخصم</span>

<div>
<select id="discountType">
<option value="amount">جنيه</option>
<option value="percent">%</option>
</select>

<input 
id="discountValue"
type="number"
min="0"
value="0"
style="width:80px"
>

</div>

</div><div class="summary-line">
<span>الخصم</span>

<div style="display:flex;gap:6px">

<input 
id="discountValue"
type="number"
min="0"
value="0"
style="width:90px"
>

<select id="discountType">
<option value="amount">ج.م</option>
<option value="percent">%</option>
</select>

</div>

</div><div class="summary-total"><span>الإجمالي النهائي</span><strong id="invoiceTotal">0 ج.م</strong></div><button class="primary full no-print" id="saveInvoice">حفظ واعتماد الفاتورة</button><button class="ghost full no-print" style="margin-top:8px" id="printInvoice">طباعة / PDF</button></aside></div>`)}
function productsPage(){return section('products',`<div class="toolbar"><div><h2>دليل الأصناف</h2><div class="copy">قاعدة بيانات دائمة: الكود والاسم والسعر لا يمكن تغييرهم بعد الإضافة.</div></div>${canOwner()?`
<div class="toolbar-actions">
<button class="primary" id="addProduct">+ تسجيل صنف ثابت</button>
<button class="secondary" id="importExcel">استيراد Excel</button>
</div>
`:''}</div><article class="card"><div class="notice">🔒 كل صنف يظهر هنا هو سجل دائم. عند وصول بضاعة جديدة سجّل توريدًا من «حركة المخزون» ولا تعدّل الصنف نفسه.</div><div class="search"><input id="catalogSearch" placeholder="ابحث في الدليل بالاسم أو الكود…"></div><div class="table-wrap"><table class="table"><thead><tr><th>الكود</th><th>اسم الصنف</th><th>الوحدة</th><th>السعر</th><th>المتاح</th><th>الحالة<th>التحكم</th></th></tr></thead><tbody id="productRows"></tbody></table></div></article>`)}
function inventoryPage(){return section('inventory',`<div class="toolbar"><div><h2>حركة المخزون</h2><div class="copy">زد الكميات بتسجيل «توريد» جديد؛ تبقى كل الحركات محفوظة كسجل مراجعة.</div></div>${canManage()?'<button class="primary" id="stockReceipt">+ تسجيل توريد</button>':''}</div><article class="card"><div class="card-title"><h3>الرصيد الحالي</h3><span class="hint">يُحسب من كل الحركات المعتمدة</span></div><div class="table-wrap"><table class="table"><thead><tr><th>الكود</th><th>الصنف</th><th>الرصيد</th><th>الوحدة</th><th>المؤشر</th></tr></thead><tbody>${state.products.map(p=>`<tr><td><code>${esc(p.code)}</code></td><td><b>${esc(p.name)}</b></td><td class="stock ${p.stock_on_hand<10?'low':''}">${num(p.stock_on_hand)}</td><td>${esc(p.unit)}</td><td>${p.stock_on_hand<10?'<span class="badge warning">منخفض</span>':'<span class="badge success">متاح</span>'}</td></tr>`).join('')}</tbody></table></div></article>`)}
function usersPage(){if(!canOwner())return '';return section('users',`<div class="toolbar"><div><h2>المستخدمون والصلاحيات</h2><div class="copy">أنت وحدك تضيف الحسابات وتحدد ما يراه أو يفعله كل مستخدم.</div></div><button class="primary" id="addUser">+ إضافة مستخدم</button></div><article class="card"><div class="notice">لا توجد شاشة تسجيل عامة. كل مستخدم يحصل على بريد وكلمة مرور يصدرهما المالك من هنا، ويمكنك إيقاف حسابه فورًا.</div><div class="table-wrap"><table class="table"><thead><tr><th>الاسم</th><th>البريد</th><th>الصلاحية</th><th>الحالة</th><th>التحكم</th></tr></thead><tbody id="userRows">${state.users.map(u=>`<tr><td><b>${esc(u.display_name)}</b></td><td dir="ltr">${esc(u.email)}</td><td><span class="badge info">${roleLabel[u.role]||u.role}</span></td><td>${u.is_active?'<span class="badge success">نشط</span>':'<span class="badge muted">موقوف</span>'}</td><td>${u.id===state.profile.id?'<span class="hint">حسابك</span>':`<button class="${u.is_active?'danger':'secondary'}" data-user-toggle="${u.id}" data-active="${u.is_active}">${u.is_active?'إيقاف':'تفعيل'}</button>`}</td></tr>`).join('')}</tbody></table></div></article>`)}
function brandPage(){if(!canOwner())return '';const s=appData();return section('brand',`<div class="toolbar"><div><h2>هوية التطبيق</h2><div class="copy">غيّر العنوان واللون وصورة الشعار في أي وقت؛ كل أجهزة الفريق تتحدّث تلقائيًا.</div></div></div><article class="card"><form id="brandForm"><div class="form-grid"><div class="field"><label>اسم التطبيق</label><input name="brand_name" required value="${esc(s.brand_name)}"></div><div class="field"><label>الوصف المختصر</label><input name="tagline" required value="${esc(s.tagline)}"></div><div class="field"><label>اللون الرئيسي</label><input name="primary_color" type="color" value="${esc(s.primary_color||'#278eea')}"></div><div class="field"><label>رابط صورة الشعار (اختياري)</label><input name="logo_url" type="url" value="${esc(s.logo_url||'')}" placeholder="https://…"></div></div><div class="notice">تمت برمجة البرنامج من (المهندس: أحمد مصطفي)</div><button class="primary" type="submit">حفظ الهوية وتطبيقها</button></form></article>`)}

function bindApp(){
  document.querySelectorAll('[data-nav],[data-go]').forEach(b=>b.addEventListener('click',()=>{state.active=b.dataset.nav||b.dataset.go;renderApp()}));
  document.querySelector('#signout').addEventListener('click',async()=>{if(state.cloud&&!state.demoMode)await state.supabase.auth.signOut();state.active='dashboard';state.invoiceLines=[];renderLogin()});
  document.querySelector('#installBtn').addEventListener('click',()=>toast('من متصفح الهاتف: افتح القائمة ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'));
  document.querySelector('#productSearch')?.addEventListener('input',renderSearch);
  document.querySelector('#results')?.addEventListener('click',e=>{const button=e.target.closest('[data-product]');if(button)addLine(button.dataset.product)});
  document.querySelector('#invoiceLines')?.addEventListener('input',changeLine);
  document.querySelector('#invoiceLines')?.addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(b){state.invoiceLines.splice(Number(b.dataset.remove),1);renderLines()}});
  document.querySelector('#clearInvoice')?.addEventListener('click',()=>{state.invoiceLines=[];renderLines();toast('تم مسح الفاتورة الجديدة.')});
  document.querySelector('#saveInvoice')?.addEventListener('click',saveInvoice);
  document.querySelector('#printInvoice')?.addEventListener('click',()=>window.print());
  document.querySelector('#catalogSearch')?.addEventListener('input',e=>renderProducts(e.target.value));
 document.querySelector('#discountValue')
?.addEventListener('input',e=>{
state.discount.value=Number(e.target.value)||0;
renderLines();
});


document.querySelector('#discountType')
?.addEventListener('change',e=>{
state.discount.type=e.target.value;
renderLines();
});
  document.querySelector('#productRows')?.addEventListener('click',e=>{

const edit=e.target.closest('[data-edit-product]');
const del=e.target.closest('[data-delete-product]');


if(edit){
 editProduct(edit.dataset.editProduct);
}


if(del){
 deleteProduct(del.dataset.deleteProduct);
}

});


document.querySelector('#addProduct')?.addEventListener('click',productDialog);
  document.querySelector('#addProduct')?.addEventListener('click',productDialog);
  document.querySelector('#importExcel')
?.addEventListener('click',importExcel);
  document.querySelector('#stockReceipt')?.addEventListener('click',receiptDialog);
  document.querySelector('#addUser')?.addEventListener('click',userDialog);
  document.querySelector('#userRows')?.addEventListener('click',e=>{const b=e.target.closest('[data-user-toggle]');if(b)toggleUser(b.dataset.userToggle,b.dataset.active!=='true')});
  document.querySelector('#brandForm')?.addEventListener('submit',saveBrand);
  renderProducts();renderLines();
}
function renderCurrent(){document.querySelectorAll('.page-section').forEach(s=>s.classList.toggle('active',s.id===`page-${state.active}`));document.querySelector('.topbar h1').textContent=pageTitle()}
function renderProducts(q=''){const host=document.querySelector('#productRows');if(!host)return;const query=q.trim().toLocaleLowerCase('ar');const rows=state.products.filter(p=>!query||p.name.toLocaleLowerCase('ar').includes(query)||p.code.toLocaleLowerCase('ar').includes(query));host.innerHTML=rows.length?rows.map(p=>`<tr><td><code>${esc(p.code)}</code></td><td><b>${esc(p.name)}</b></td><td>${esc(p.unit)}</td><td>${money(p.sale_price)}</td><td class="stock ${p.stock_on_hand<10?'low':''}">${num(p.stock_on_hand)}</td>
<td>
<button class="secondary" data-edit-product="${p.id}">
✏️ تعديل
</button>


</button>
</td></tr>`).join(''):'<tr><td class="empty" colspan="6">لا توجد نتائج مطابقة.</td></tr>'}
function renderSearch(e){const host=document.querySelector('#results'),q=e.target.value.trim().toLocaleLowerCase('ar');if(!q){host.classList.remove('show');return}const results=state.products.filter(p=>p.name.toLocaleLowerCase('ar').includes(q)||p.code.toLocaleLowerCase('ar').startsWith(q)).slice(0,7);host.innerHTML=results.length?results.map(p=>`<button class="result" data-product="${p.id}"><span><b>${esc(p.name)}</b><small> · ${esc(p.code)} · المتاح: ${num(p.stock_on_hand)}</small></span><strong>${money(p.sale_price)}</strong></button>`).join(''):'<div class="empty">لا يوجد صنف بهذا البحث.</div>';host.classList.add('show')}
function addLine(productId){const p=state.products.find(x=>x.id===productId);if(!p)return;const existing=state.invoiceLines.find(x=>x.product.id===p.id);if(existing)existing.qty+=1;else state.invoiceLines.push({product:p,qty:1});document.querySelector('#productSearch').value='';document.querySelector('#results').classList.remove('show');renderLines()}
function changeLine(e){const row=e.target.closest('[data-line]');if(!row)return;const line=state.invoiceLines[Number(row.dataset.line)];line.qty=Math.max(.01,Number(e.target.value)||.01);renderLines()}
function renderLines(){const host=document.querySelector('#invoiceLines');if(!host)return;host.innerHTML=state.invoiceLines.length?state.invoiceLines.map((l,i)=>`<tr data-line="${i}"><td><b>${esc(l.product.name)}</b><br><small class="hint">${esc(l.product.unit)}</small></td><td><code>${esc(l.product.code)}</code></td><td>${money(l.product.sale_price)}</td><td><input aria-label="الكمية" type="number" min=".01" step=".01" value="${l.qty}" style="width:68px"></td><td><b>${money(l.product.sale_price*l.qty)}</b></td><td class="no-print"><button class="danger" data-remove="${i}">×</button></td></tr>`).join(''):'<tr><td class="empty" colspan="6">أضف صنفًا من شريط البحث.</td></tr>';const total=state.invoiceLines.reduce((a,l)=>a+l.product.sale_price*l.qty,0);document.querySelector('#lineCount').textContent=state.invoiceLines.length;document.querySelector('#subTotal').textContent=money(total);let discount=0;

if(state.discount.type==='percent'){
discount = total * (state.discount.value/100);
}else{
discount = state.discount.value;
}

let finalTotal=Math.max(0,total-discount);

document.querySelector('#subTotal').textContent=money(total);
document.querySelector('#invoiceTotal').textContent=money(finalTotal);}
async function saveInvoice(){
  const customer=document.querySelector('#customerName').value.trim()||'عميل نقدي';if(!state.invoiceLines.length){toast('أضف صنفًا واحدًا على الأقل قبل الحفظ.');return}
  const total=state.invoiceLines.reduce((a,l)=>a+l.product.sale_price*l.qty,0);
  if(state.demoMode){state.invoices.unshift({id:id(),invoice_no:'AM-2026-'+String(125+state.invoices.length).padStart(5,'0'),customer_name:customer,total,status:'finalized',created_at:new Date().toISOString()});state.invoiceLines=[];renderApp();toast('تم اعتماد الفاتورة في المعاينة.');return}
  const sb=state.supabase,number='AM-'+new Date().getFullYear()+'-'+String(Date.now()).slice(-6);
  const {data:invoice,error}=await sb.from('invoices').insert({invoice_no:number,customer_name:customer,customer_phone:document.querySelector('#customerPhone').value.trim(),total,status:'draft'}).select().single();
  if(error){toast('تعذر حفظ الفاتورة: '+error.message);return}
  const lines=state.invoiceLines.map(l=>({invoice_id:invoice.id,product_id:l.product.id,product_code:l.product.code,product_name:l.product.name,unit:l.product.unit,unit_price:l.product.sale_price,quantity:l.qty,line_total:l.product.sale_price*l.qty}));
  const {error:lineErr}=await sb.from('invoice_lines').insert(lines);if(lineErr){toast('تم إنشاء الفاتورة لكن تعذر حفظ بنودها.');return}
  const {error:finalErr}=await sb.rpc('finalize_invoice',{target_invoice:invoice.id});if(finalErr){toast('تم حفظ مسودة الفاتورة. راجع المخزون قبل الاعتماد.');return}
  state.invoiceLines=[];await loadCloud();renderApp();toast('تم حفظ واعتماد الفاتورة بنجاح.')
}
function openDialog(title,body,onSubmit){dialog.className='dialog';dialog.innerHTML=`<form method="dialog" class="dialog-body" id="modalForm"><div class="dialog-head"><h3>${title}</h3><button class="close" value="cancel" aria-label="إغلاق">×</button></div>${body}</form>`;dialog.showModal();document.querySelector('#modalForm').addEventListener('submit',e=>{e.preventDefault();onSubmit(new FormData(e.currentTarget))})}
function productDialog(){openDialog('تسجيل صنف ثابت',`<div class="notice">بعد الحفظ لا يمكن تعديل أو حذف كود الصنف أو اسمه أو سعره. تأكد من البيانات قبل المتابعة.</div><div class="form-grid"><div class="field"><label>كود الصنف *</label><input name="code" required placeholder="PVC-110-20"></div><div class="field"><label>اسم الصنف *</label><input name="name" required placeholder="مثال: كوع PVC 1/2"></div><div class="field"><label>الوحدة *</label><input name="unit" required value="قطعة"></div><div class="field"><label>سعر البيع *</label><input name="sale_price" required type="number" min="0" step=".01"></div><div class="field"><label>رصيد أول المدة</label><input name="opening_stock" type="number" min="0" step=".01" value="0"></div></div><div class="dialog-actions"><button class="ghost" value="cancel">إلغاء</button><button class="primary">تأكيد وحفظ دائم</button></div>`,saveProduct)}
async function saveProduct(form){const product={id:id(),code:form.get('code').trim(),name:form.get('name').trim(),unit:form.get('unit').trim(),sale_price:Number(form.get('sale_price')),stock_on_hand:Number(form.get('opening_stock')),created_at:new Date().toISOString()};if(state.products.some(p=>p.code===product.code)){toast('هذا الكود مسجل بالفعل.');return}if(state.demoMode){state.products.unshift(product);dialog.close();renderApp();toast('تم تسجيل الصنف كسجل ثابت في المعاينة.');return}const {error}=await state.supabase.from('products').insert({code:product.code,name:product.name,unit:product.unit,sale_price:product.sale_price});if(error){toast('تعذر إضافة الصنف: '+error.message);return}const {data:p}=await state.supabase.from('products').select('id').eq('code',product.code).single();if(product.stock_on_hand>0&&p)await state.supabase.from('inventory_movements').insert({product_id:p.id,quantity:product.stock_on_hand,movement_type:'opening',note:'رصيد أول المدة'});dialog.close();await loadCloud();renderApp();toast('تم حفظ الصنف ولا يمكن تعديله بعد الآن.')}
function receiptDialog(){const options=state.products.map(p=>`<option value="${p.id}">${esc(p.code)} — ${esc(p.name)}</option>`).join('');openDialog('تسجيل توريد جديد',`<div class="notice">هذه عملية توريد جديدة ولا تغيّر بيانات الصنف الأصلية.</div><div class="field"><label>الصنف</label><select name="product_id" required>${options}</select></div><div class="field"><label>الكمية الواردة</label><input name="quantity" type="number" min=".01" step=".01" required></div><div class="field"><label>ملاحظة / رقم إذن التوريد</label><input name="note" required placeholder="مثال: توريد المورد رقم 122"></div><div class="dialog-actions"><button class="ghost" value="cancel">إلغاء</button><button class="primary">تسجيل التوريد</button></div>`,saveReceipt)}
async function saveReceipt(form){const product=state.products.find(p=>p.id===form.get('product_id')),qty=Number(form.get('quantity'));if(state.demoMode){product.stock_on_hand+=qty;dialog.close();renderApp();toast('تم تسجيل التوريد في المعاينة.');return}const {error}=await state.supabase.from('inventory_movements').insert({product_id:product.id,quantity:qty,movement_type:'receipt',note:form.get('note').trim()});if(error){toast('تعذر تسجيل التوريد: '+error.message);return}dialog.close();await loadCloud();renderApp();toast('تم تسجيل التوريد كسجل دائم.')}
function userDialog(){openDialog('إضافة مستخدم',`<div class="notice">ستصل للمستخدم رسالة دعوة لإنشاء كلمة مروره. لا يرى إلا ما تسمح له به الصلاحية المختارة.</div><div class="field"><label>الاسم</label><input name="display_name" required></div><div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" required></div><div class="field"><label>الصلاحية</label><select name="role"><option value="seller">مبيعات — فواتير فقط</option><option value="manager">مدير مخزن — أصناف وتوريد</option><option value="viewer">عرض فقط</option></select></div><div class="dialog-actions"><button class="ghost" value="cancel">إلغاء</button><button class="primary">إرسال الدعوة</button></div>`,saveUser)}
async function saveUser(form){if(state.demoMode){state.users.push({id:id(),display_name:form.get('display_name'),email:form.get('email'),role:form.get('role'),is_active:true});dialog.close();renderApp();toast('تمت إضافة المستخدم في المعاينة.');return}const {error}=await state.supabase.functions.invoke('manage-users',{body:{action:'invite',display_name:form.get('display_name'),email:form.get('email'),role:form.get('role')}});if(error){toast('تعذر إرسال الدعوة: '+error.message);return}dialog.close();await loadCloud();renderApp();toast('تم إرسال دعوة المستخدم وتحديد صلاحيته.')}
async function toggleUser(profileId,isActive){if(state.demoMode){const user=state.users.find(u=>u.id===profileId);if(user)user.is_active=isActive;renderApp();toast(isActive?'تم تفعيل المستخدم.':'تم إيقاف المستخدم.');return}const {error}=await state.supabase.functions.invoke('manage-users',{body:{action:'set-active',profile_id:profileId,is_active:isActive}});if(error){toast('تعذر تحديث المستخدم: '+error.message);return}await loadCloud();renderApp();toast(isActive?'تم تفعيل المستخدم.':'تم إيقاف المستخدم.')}
async function saveBrand(form){const settings={brand_name:form.get('brand_name').trim(),tagline:form.get('tagline').trim(),primary_color:form.get('primary_color'),logo_url:form.get('logo_url').trim()};if(state.demoMode){state.settings={...state.settings,...settings};applyBrand();renderApp();toast('تم تحديث هوية المعاينة.');return}const {error}=await state.supabase.from('company_settings').update(settings).eq('id',state.settings.id);if(error){toast('تعذر حفظ الهوية: '+error.message);return}state.settings={...state.settings,...settings};applyBrand();renderApp();toast('تم تحديث هوية التطبيق على كل الأجهزة.')}

if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));
async function importExcel(){

const input=document.createElement('input');

input.type='file';
input.accept='.xlsx,.xls';

input.onchange=async e=>{

const file=e.target.files[0];

if(!file)return;

const reader=new FileReader();

reader.onload=async function(evt){

const data=new Uint8Array(evt.target.result);

const workbook=XLSX.read(data,{type:'array'});

const sheet=workbook.Sheets[workbook.SheetNames[0]];

const rows=XLSX.utils.sheet_to_json(sheet);

let imported=0;

for(const row of rows){

const product={

code:String(row.code||row.الكود||'').trim(),

name:String(row.name||row.الاسم||'').trim(),

unit:String(row.unit||row.الوحدة||'قطعة'),

sale_price:Number(row.sale_price||row.السعر||0),

stock_on_hand:Number(row.stock||row.الكمية||0)

};

if(!product.code || !product.name) continue;

console.log(product);
const exists=state.products.some(
p=>p.code===product.code
);
console.log("exists =", exists);

if(exists) continue;

if(state.demoMode){

state.products.push({
id:id(),
...product,
created_at:new Date().toISOString()
});

}else{

const {error}=await state.supabase
.from('products')
.insert({
code:product.code,
name:product.name,
unit:product.unit,
sale_price:product.sale_price
});

if(!error){
imported++;
}

}

}

if(!state.demoMode){
await loadCloud();
}

renderApp();

toast(`تم استيراد ${imported} صنف`);

};

reader.readAsArrayBuffer(file);

};

input.click();

}
boot();
function editProduct(productId){

const product=state.products.find(p=>p.id===productId);

if(!product)return;

openDialog(
'تعديل الصنف',

`

<div class="form-grid">

<div class="field">
<label>الكود</label>
<input name="code" value="${esc(product.code)}">
</div>

<div class="field">
<label>الاسم</label>
<input name="name" value="${esc(product.name)}">
</div>

<div class="field">
<label>الوحدة</label>
<input name="unit" value="${esc(product.unit)}">
</div>

<div class="field">
<label>السعر</label>
<input
name="sale_price"
type="number"
step="0.00"
min="0"
value="${product.sale_price}">
</div>

</div>

<div class="dialog-actions">

<button class="ghost" value="cancel">
إلغاء
</button>

<button class="primary" type="submit">
حفظ التعديل
</button>

</div>

`,

async(form)=>{

const data={
code:form.get('code').trim(),
name:form.get('name').trim(),
unit:form.get('unit').trim(),
sale_price:Number(form.get('sale_price'))
};

if(state.demoMode){

Object.assign(product,data);

dialog.close();

renderApp();

toast('تم تعديل الصنف');

return;

}

console.log("productId =", productId);
console.log("data =", data);
const {error}=await state.supabase
.from('products')
.update(data)
.eq('id',productId);

if(error){

console.error(error);
alert(error.message);

return;

}

console.log("تم التعديل بنجاح");

dialog.close();

await loadCloud();

renderApp();

toast('تم تعديل الصنف بنجاح');

}

);

}


async function deleteProduct(productId){

const product = state.products.find(p=>p.id===productId);

if(!product)return;

if(!confirm(`هل تريد حذف الصنف ${product.name}؟`)){
return;
}


if(state.demoMode){

state.products = state.products.filter(p=>p.id!==productId);

renderApp();

renderApp();
toast('تم إيقاف الصنف');

return;

}


// حذف من Supabase
const {error}=await state.supabase
.from('products')
.update({
    is_active:false
})
.eq('id',productId);


if(error){

toast('تعذر حذف الصنف: '+error.message);

return;

}


await loadCloud();

renderApp();

await loadCloud();
renderApp();
toast('تم حذف الصنف نهائيًا');

}


