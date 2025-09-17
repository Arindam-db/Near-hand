/*********************** Simple client-side 'DB' using localStorage ***********************/
const DB = {
  key: 'nearhand_db_v1',
  load(){
    const raw = localStorage.getItem(this.key)
    if(raw) return JSON.parse(raw)
    const initial = {users:[], providers:[], services:[], bookings:[], reviews:[]}
    localStorage.setItem(this.key, JSON.stringify(initial))
    return initial
  },
  save(data){ localStorage.setItem(this.key, JSON.stringify(data)) }
}

let db = DB.load()
let currentUser = null

// utility: id generator
function newid(prefix){ return prefix+Date.now().toString(36).slice(-6)}

// optional Supabase auth
let supa = null
let authEnabled = false
try {
  if (window.__SUPABASE_URL__ && window.__SUPABASE_ANON_KEY__ && typeof supabase !== 'undefined') {
    supa = supabase.createClient(window.__SUPABASE_URL__, window.__SUPABASE_ANON_KEY__)
    authEnabled = true
  }
} catch (e) { authEnabled = false }

let authMode = 'login' // or 'signup'

// header auth UI controls
const loginBtnEl = document.getElementById('loginBtn')
const logoutBtnEl = document.getElementById('logoutBtn')
const userChipEl = document.getElementById('userChip')
function setHeaderAuthUI(user){
  currentUser = user
  if(userChipEl){ userChipEl.textContent = user ? (user.name||user.email||'User') : '' }
  const hasUser = !!user
  if(userChipEl) userChipEl.classList.toggle('hidden', !hasUser)
  if(logoutBtnEl) logoutBtnEl.classList.toggle('hidden', !hasUser)
  if(loginBtnEl) loginBtnEl.classList.toggle('hidden', hasUser)
}

async function initSession(){
  if(authEnabled){
    try{
      const { data } = await supa.auth.getSession()
      const sbUser = data?.session?.user
      if(sbUser){
        const profile = { id: sbUser.id, email: sbUser.email, name: sbUser.user_metadata?.name || (sbUser.email||'').split('@')[0] }
        sessionStorage.setItem('nearhand_user', JSON.stringify(profile))
        setHeaderAuthUI(profile)
      } else {
        const local = getCurrentUser()
        setHeaderAuthUI(local)
      }
    }catch(e){ setHeaderAuthUI(getCurrentUser()) }
    if(supa?.auth?.onAuthStateChange){
      supa.auth.onAuthStateChange((_event, session)=>{
        const sbUser = session?.user || null
        if(sbUser){
          const profile = { id: sbUser.id, email: sbUser.email, name: sbUser.user_metadata?.name || (sbUser.email||'').split('@')[0] }
          sessionStorage.setItem('nearhand_user', JSON.stringify(profile))
          setHeaderAuthUI(profile)
        } else {
          sessionStorage.removeItem('nearhand_user')
          setHeaderAuthUI(null)
        }
      })
    }
  } else {
    setHeaderAuthUI(getCurrentUser())
  }
}

// sample seed data (only if empty)
function seed(){
  if(db.providers.length) return
  const p1 = {id:newid('p_'),name:'Aman Rao',email:'aman@example.com',phone:'7000000001',category:'Photographer',bio:'Portrait & event photographer',rating:4.8}
  const s1 = {id:newid('s_'),provider_id:p1.id,category:'Photographer',title:'Portrait photoshoot (1 hr)',price:1200,duration_minutes:60,description:'Studio/Outdoor portrait session',image:''}
  const p2 = {id:newid('p_'),name:'Sima Sen',email:'sima@example.com',phone:'7000000002',category:'Barber',bio:'Classic & modern cuts',rating:4.6}
  const s2 = {id:newid('s_'),provider_id:p2.id,category:'Barber',title:'Men haircut',price:300,duration_minutes:30,description:'Quick stylish cut',image:''}
  db.providers.push(p1,p2)
  db.services.push(s1,s2)
  DB.save(db)
}

seed()

// render functions
function renderServices(list){
  const grid = document.getElementById('servicesGrid')
  grid.innerHTML=''
  list.forEach(s=>{
    const prov = db.providers.find(p=>p.id===s.provider_id) || {name:'Unknown',rating:0}
    const card = document.createElement('div'); card.className='card'
    card.innerHTML = `
      <div class="service-img">${s.category}</div>
      <div class="mt-10 fw-600">${s.title}</div>
      <div class="meta">
        <div class="small muted">by ${prov.name}</div>
        <div><span class="rating">★ ${prov.rating||0}</span></div>
      </div>
      <div class="flex justify-between items-center mt-10">
        <div class="fw-700">₹${s.price}</div>
        <div><button class="btn" onclick='openBooking("${s.id}")'>Book</button></div>
      </div>
    `
    grid.appendChild(card)
  })
  document.getElementById('count').textContent = list.length
}

function renderProviders(){
  const list = document.getElementById('providers'); list.innerHTML=''
  db.providers.forEach(p=>{
    const div = document.createElement('div'); div.className='provider-item'
    div.innerHTML = `
      <div class="avatar">${p.name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
      <div class="flex-1">
        <div class="fw-700">${p.name} <span class="small muted">• ${p.category}</span></div>
        <div class="small muted">${p.bio||''}</div>
        <div class="mt-8"><span class="rating">★ ${p.rating||0}</span></div>
      </div>
      <div><button class="btn" onclick='openProviderProfile("${p.id}")'>View</button></div>
    `
    list.appendChild(div)
  })
}

// initial render
;(async function init(){
  await initSession()
  if(authEnabled){
    try{
      const providers = await dataListProviders()
      const services = await dataListServices()
      db.providers = providers||[]
      db.services = services||[]
    }catch(e){}
  }
  renderServices(db.services)
  renderProviders()
})()

// search
document.getElementById('searchBtn').addEventListener('click', ()=>{
  const q = document.getElementById('searchInput').value.trim().toLowerCase()
  if(!q){ renderServices(db.services); return }
  const filtered = db.services.filter(s=>s.title.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || (db.providers.find(p=>p.id===s.provider_id)?.name||'').toLowerCase().includes(q))
  renderServices(filtered)
})

// modals
document.getElementById('openProviderBtn').addEventListener('click', ()=>openModal('providerModal'))
document.getElementById('loginBtn').addEventListener('click', ()=>openModal('loginModal'))
if(logoutBtnEl){ logoutBtnEl.addEventListener('click', async ()=>{
  try{ if(authEnabled){ await supa.auth.signOut() } }catch(e){}
  sessionStorage.removeItem('nearhand_user'); setHeaderAuthUI(null)
})}

function openModal(id){ document.getElementById(id).classList.add('open') }
function closeModal(id){ document.getElementById(id).classList.remove('open') }

// auth UI helpers
const authMsgEl = document.getElementById('authMsg')
const authLoginTab = document.getElementById('authLoginTab')
const authSignupTab = document.getElementById('authSignupTab')
const labelName = document.getElementById('label_name')
function setAuthMode(mode){
  authMode = mode
  if(authLoginTab && authSignupTab){
    const isLogin = mode==='login'
    authLoginTab.classList.toggle('secondary', true)
    authSignupTab.classList.toggle('secondary', true)
    authLoginTab.setAttribute('aria-pressed', String(isLogin))
    authSignupTab.setAttribute('aria-pressed', String(!isLogin))
  }
  if(labelName){ labelName.classList.toggle('hidden', mode!=='signup') }
  if(authMsgEl){ authMsgEl.textContent = authEnabled ? (mode==='login'?'Enter your credentials to log in.':'Create an account.') : 'Demo mode: password ignored; no server required.' }
}
if(authLoginTab){ authLoginTab.onclick = ()=>setAuthMode('login') }
if(authSignupTab){ authSignupTab.onclick = ()=>setAuthMode('signup') }
setAuthMode('login')

// save provider
document.getElementById('saveProvider').addEventListener('click', async ()=>{
  const name = document.getElementById('prov_name').value.trim()
  const email = document.getElementById('prov_email').value.trim()
  const phone = document.getElementById('prov_phone').value.trim()
  const category = document.getElementById('prov_category').value
  const title = document.getElementById('prov_service_title').value
  const price = parseInt(document.getElementById('prov_price').value,10) || 0
  const desc = document.getElementById('prov_desc').value
  if(!name||!email||!title){ alert('Please fill name, email & service title'); return }
  try{
    const prov = await dataInsertProviderWithService({name,email,phone,category,title,price,description:desc})
    if(authEnabled){
      const providers = await dataListProviders(); const services = await dataListServices()
      db.providers = providers||[]; db.services = services||[]
    }
    renderServices(db.services); renderProviders(); closeModal('providerModal')
    alert('Provider created & service published')
  }catch(e){ alert('Failed to save: '+(e?.message||'Unknown')) }
})

// auth: login/signup using Supabase if enabled, else demo fallback
document.getElementById('loginSubmit').addEventListener('click', async ()=>{
  const name = (document.getElementById('client_name')?.value||'').trim()
  const email = (document.getElementById('client_email')?.value||'').trim()
  const password = (document.getElementById('client_password')?.value||'').trim()
  if(!email){ alert('Enter email'); return }

  if(authEnabled){
    try{
      if(authMode==='signup'){
        if(!password){ alert('Enter password'); return }
        const { data, error } = await supa.auth.signUp({ email, password, options:{ data:{ name } } })
        if(error) throw error
        const sbUser = data.user
        if(sbUser){
          let user = db.users.find(u=>u.email===email)
          if(!user){ user={id:newid('u_'),name:name||email.split('@')[0],email,created_at:Date.now()}; db.users.push(user); DB.save(db) }
          sessionStorage.setItem('nearhand_user', JSON.stringify(user))
        }
        closeModal('loginModal'); alert('Signup complete. Check your email if confirmation is required.')
      } else {
        if(!password){ alert('Enter password'); return }
        const { data, error } = await supa.auth.signInWithPassword({ email, password })
        if(error) throw error
        let user = db.users.find(u=>u.email===email)
        if(!user){
          const profileName = name||email.split('@')[0]
          user={id:newid('u_'),name:profileName,email,created_at:Date.now()}
          db.users.push(user); DB.save(db)
        }
        sessionStorage.setItem('nearhand_user', JSON.stringify(user))
        closeModal('loginModal'); alert('Logged in as '+(user.name||email))
      }
    }catch(err){ alert('Auth error: '+(err?.message||'Unknown')) }
  } else {
    // demo fallback: ignore password, require name for first-time setup
    if(authMode==='signup' && !name){ alert('Enter name to sign up'); return }
    let user = db.users.find(u=>u.email===email)
    if(!user){
      const displayName = name || email.split('@')[0]
      user={id:newid('u_'),name:displayName,email,created_at:Date.now()}
      db.users.push(user); DB.save(db)
    }
    sessionStorage.setItem('nearhand_user', JSON.stringify(user))
    closeModal('loginModal'); alert('Logged in as '+(user.name||email)+' (demo)')
  }
})

// booking flow
function openBooking(serviceId){
  const s = db.services.find(x=>x.id===serviceId); if(!s) return
  const prov = db.providers.find(p=>p.id===s.provider_id)
  const body = document.getElementById('bookingBody');
  body.innerHTML = `
    <div class="fw-700">${s.title}</div>
    <div class="small muted">by ${prov.name} • ${s.category}</div>
    <div class="mt-8">Price: <strong>₹${s.price}</strong></div>
    <label>Choose date/time <input id='bk_datetime' type='datetime-local' /></label>
    <label>Assurance deposit (min ₹50) <input id='bk_deposit' type='number' value='${Math.min(200, Math.max(50, Math.round(s.price*0.1)))}' /></label>
    <div class='row mt-10'>
      <button class='btn' id='confirmBook'>Pay & Book</button>
      <button class='btn secondary' onclick="closeModal('bookingModal')">Cancel</button>
    </div>
  `
  openModal('bookingModal')
  document.getElementById('confirmBook').onclick = ()=>confirmBooking(serviceId)
}

function getCurrentUser(){
  try{ return JSON.parse(sessionStorage.getItem('nearhand_user')) }catch(e){return null}
}

async function confirmBooking(serviceId){
  const user = getCurrentUser(); if(!user){ alert('Please login first'); openModal('loginModal'); return }
  const datetime = document.getElementById('bk_datetime').value
  const deposit = parseInt(document.getElementById('bk_deposit').value,10) || 0
  if(!datetime){ alert('Select datetime'); return }
  try{
    await dataInsertBooking({ service_id: serviceId, client_id: user.id, start_at: datetime, deposit_paid: deposit })
  }catch(e){ alert('Failed to book: '+(e?.message||'Unknown')); return }
  closeModal('bookingModal')
  alert('Booking created')
  renderProviders()
}

// open provider profile with ability to rate and view bookings
function openProviderProfile(pid){
  const p = db.providers.find(x=>x.id===pid); if(!p) return
  const body = document.getElementById('bookingBody');
  const services = db.services.filter(s=>s.provider_id===pid)
  body.innerHTML = `<div class='fw-700'>${p.name}</div><div class='muted small'>${p.category} • ${p.bio||''}</div><div class='mt-8'>Services:</div>`
  services.forEach(s=>{
    const el = document.createElement('div'); el.className='card mt-8'
    el.innerHTML = `
      <div class='fw-600'>${s.title}</div>
      <div class='small muted'>₹${s.price}</div>
      <div class='mt-8'><button class='btn' onclick='openBooking("${s.id}")'>Book</button></div>
    `
    body.appendChild(el)
  })
  // rating UI
  const rid = document.createElement('div'); rid.className='mt-12'
  rid.innerHTML = `
    <div class='fw-600'>Leave a rating</div>
    <div class='stars' id='stars'>${[1,2,3,4,5].map(i=>`<button data-i='${i}'>☆</button>`).join('')}</div>
    <textarea id='reviewText' rows='2' class='mt-8' placeholder='Write a short review (optional)'></textarea>
    <div class='mt-8'><button class='btn' id='submitReview'>Submit Review</button></div>
  `
  body.appendChild(rid)
  openModal('bookingModal')
  // stars behaviour
  const stars = rid.querySelectorAll('button[data-i]')
  stars.forEach(bt=>bt.onclick=()=>{ stars.forEach(x=>x.classList.remove('active')); for(let i=0;i<parseInt(bt.dataset.i);i++){stars[i].classList.add('active')} })
  document.getElementById('submitReview').onclick = ()=>{
    const rating = Array.from(stars).filter(s=>s.classList.contains('active')).length
    const comment = document.getElementById('reviewText').value.trim()
    if(!rating){ alert('Choose a rating'); return }
    // create review and update provider rating (simple average)
    const review = {id:newid('r_'),provider_id:pid,booking_id:null,rating,comment,created_at:Date.now(),author:getCurrentUser()?.id||null}
    db.reviews.push(review)
    // recompute rating
    const provReviews = db.reviews.filter(r=>r.provider_id===pid)
    const avg = provReviews.reduce((a,b)=>a+b.rating,0)/provReviews.length
    p.rating = Math.round(avg*10)/10
    DB.save(db)
    alert('Thanks for the review!'); closeModal('bookingModal'); renderProviders(); renderServices(db.services)
  }
}

// quick helper to open featured section
document.getElementById('showFeatured').addEventListener('click', ()=>{
  window.scrollTo({top:document.querySelector('#servicesGrid').offsetTop-80,behavior:'smooth'})
})

// keyboard accessibility: close modal with Escape
window.addEventListener('keydown', e=>{ if(e.key==='Escape'){ document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open')) } })

// developer helper: clear DB (uncomment to use)
// localStorage.removeItem(DB.key)


