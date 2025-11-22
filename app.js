document.addEventListener('DOMContentLoaded', () => {
  // Storage Keys
  const STORAGE = { USERS:'ms_users', CURRENT:'ms_current', POSTS:'ms_posts', THEME:'ms_theme' };
  const byId = id => document.getElementById(id);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);
  function load(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}
  function save(k,v){localStorage.setItem(k,JSON.stringify(v))}

  // Data
  let users = load(STORAGE.USERS,[]), currentUser = load(STORAGE.CURRENT,null), posts = load(STORAGE.POSTS,[]), theme = localStorage.getItem(STORAGE.THEME) || 'light';

  // Elements
  const navUser=byId('navUser'), navName=byId('navName'), navAvatar=byId('navAvatar');
  const authWrapper=byId('authWrapper'), signupView=byId('signupView'), loginView=byId('loginView');
  const signupName=byId('signupName'), signupEmail=byId('signupEmail'), signupPassword=byId('signupPassword'), signupAvatarInput=byId('signupAvatarInput'), signupBtn=byId('signupBtn'), goToLogin=byId('goToLogin');
  const loginEmail=byId('loginEmail'), loginPassword=byId('loginPassword'), loginBtn=byId('loginBtn'), goToSignup=byId('goToSignup');
  const app=byId('app'), composerAvatar=byId('composerAvatar'), composerText=byId('composerText'), composerImageUrl=byId('composerImageUrl'), composerImageFile=byId('composerImageFile'), publishBtn=byId('publishBtn'), clearComposer=byId('clearComposer');
  const postsList=byId('postsList'), globalSearch=byId('globalSearch'), globalSort=byId('globalSort');
  const themeToggle=byId('themeToggle');
  const editPopup=byId('editPopup'), editText=byId('editText'), editImageUrl=byId('editImageUrl'), cancelEdit=byId('cancelEdit'), saveEdit=byId('saveEdit');

  // Theme
  function applyTheme(t){ 
      if(t==='dark'){document.body.classList.add('dark'); themeToggle.textContent='☀️';}
      else{document.body.classList.remove('dark'); themeToggle.textContent='🌙';}
      localStorage.setItem(STORAGE.THEME,t);
  }
  applyTheme(theme);
  themeToggle.addEventListener('click',()=>{theme=(theme==='dark')?'light':'dark'; applyTheme(theme)})

  // Utilities
  function readFileAsDataURL(file){ return new Promise((res,rej)=>{const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file)})}
  function defaultAvatar(name){ 
      const initials=(name||'U').split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase();
      return 'data:image/svg+xml;utf8,'+encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><rect width='100%' height='100%' fill='#e6e9ef'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' font-family='Arial' font-size='48' fill='#7b8794'>${initials}</text></svg>`);
  }

  // Auth Handlers
  goToLogin.addEventListener('click',()=>{signupView.classList.add('hidden'); loginView.classList.remove('hidden');})
  goToSignup.addEventListener('click',()=>{loginView.classList.add('hidden'); signupView.classList.remove('hidden');})

  signupBtn.addEventListener('click', async ()=>{
      const name = signupName.value.trim(), email = signupEmail.value.trim().toLowerCase(), password = signupPassword.value;
      if(!name||!email||!password) return alert('Fill all fields');
      if(users.some(u=>u.email===email)) return alert('Email already exists');
      let avatar='';
      const file = signupAvatarInput.files[0];
      if(file) avatar = await readFileAsDataURL(file);
      const user = {id:uid(), name, email, password, avatar};
      users.push(user); save(STORAGE.USERS, users);
      alert('Account created! Please login.');
      signupName.value=signupEmail.value=signupPassword.value=''; signupAvatarInput.value='';
      signupView.classList.add('hidden'); loginView.classList.remove('hidden');
  })

  loginBtn.addEventListener('click', ()=>{
      const email = loginEmail.value.trim().toLowerCase(), password = loginPassword.value;
      const user = users.find(u=>u.email===email && u.password===password);
      if(!user) return alert('Invalid email or password');
      currentUser = {id:user.id, name:user.name, email:user.email, avatar:user.avatar||''};
      save(STORAGE.CURRENT, currentUser);
      loginEmail.value=loginPassword.value='';
      enterApp();
  })

  byId('logoutBtn').addEventListener('click', ()=>{
      if(!confirm('Logout?')) return;
      currentUser=null; localStorage.removeItem(STORAGE.CURRENT); exitApp();
  })

  // App Boot
  function boot(){ 
      users=load(STORAGE.USERS,[]); posts=load(STORAGE.POSTS,[]); 
      currentUser ? enterApp() : (authWrapper.classList.remove('hidden'), app.classList.add('hidden'), navUser.classList.add('hidden'))
  }
  boot();

  // Enter / Exit App
  function enterApp(){ 
      authWrapper.classList.add('hidden'); app.classList.remove('hidden'); 
      navUser.classList.remove('hidden'); 
      navName.textContent=currentUser.name; 
      navAvatar.src=currentUser.avatar||defaultAvatar(currentUser.name);
      composerAvatar.src=currentUser.avatar||defaultAvatar(currentUser.name);
      renderPosts();
  }
  function exitApp(){ authWrapper.classList.remove('hidden'); app.classList.add('hidden'); navUser.classList.add('hidden'); }

  // Composer Handlers
  composerImageFile.addEventListener('change', async e=>{
      const f = e.target.files[0]; 
      if(!f) return; 
      composerImageUrl.value=''; 
      composerImageFile.dataset.img = await readFileAsDataURL(f);
  })
  clearComposer.addEventListener('click', ()=>{ composerText.value=''; composerImageUrl.value=''; composerImageFile.value=''; delete composerImageFile.dataset.img; })

  publishBtn.addEventListener('click', async ()=>{
      const text = composerText.value.trim(); 
      let img = composerImageUrl.value.trim();
      if(!text && !img && !composerImageFile.dataset.img) return alert('Write something or add image');
      if(composerImageFile.dataset.img) img = composerImageFile.dataset.img;
      const newPost = {id:uid(), userId:currentUser.id, userName:currentUser.name, userAvatar:currentUser.avatar||'', text, image:img||'', likes:[], timestamp:Date.now()};
      posts.unshift(newPost); save(STORAGE.POSTS, posts);
      composerText.value=''; composerImageUrl.value=''; composerImageFile.value=''; delete composerImageFile.dataset.img;
      renderPosts();
  })

  // Render Posts
  function renderPosts(){
      let filtered = [...posts];
      const search = globalSearch.value.trim().toLowerCase();
      if(search) filtered = filtered.filter(p=>p.text.toLowerCase().includes(search));
      const sort = globalSort.value;
      if(sort==='latest') filtered.sort((a,b)=>b.timestamp-a.timestamp);
      else if(sort==='oldest') filtered.sort((a,b)=>a.timestamp-b.timestamp);
      else if(sort==='mostLiked') filtered.sort((a,b)=>b.likes.length - a.likes.length);
      postsList.innerHTML='';
      filtered.forEach(post=>{
          const div = document.createElement('div'); div.className='post';
          div.innerHTML=`
          <div class="post-header">
              <div class="post-author">
                  <img src="${post.userAvatar||defaultAvatar(post.userName)}" class="avatar">
                  <strong>${post.userName}</strong>
              </div>
              ${post.userId===currentUser.id?`<button class="delete-btn" data-id="${post.id}">Delete</button>`:''}
          </div>
          <div class="post-body">${post.text}</div>
          ${post.image?`<img src="${post.image}" class="post-image">`:''}
          <div class="post-actions">
              <span class="like-btn ${post.likes.includes(currentUser.id)?'liked':''}" data-id="${post.id}">❤️ ${post.likes.length}</span>
              ${post.userId===currentUser.id?`<button class="btn small" data-edit="${post.id}">Edit</button>`:''}
          </div>
          `;
          postsList.appendChild(div);
      });
      attachPostHandlers();
  }

  // Post Action Handlers
  function attachPostHandlers(){
      document.querySelectorAll('.like-btn').forEach(btn=>{
          btn.onclick = ()=>{
              const id = btn.dataset.id;
              const post = posts.find(p=>p.id===id);
              if(!post) return;
              if(post.likes.includes(currentUser.id)) post.likes = post.likes.filter(l=>l!==currentUser.id);
              else post.likes.push(currentUser.id);
              save(STORAGE.POSTS, posts);
              renderPosts();
          }
      })
      document.querySelectorAll('.delete-btn').forEach(btn=>{
          btn.onclick = ()=>{
              const id = btn.dataset.id;
              if(confirm('Delete this post?')){
                  posts = posts.filter(p=>p.id!==id);
                  save(STORAGE.POSTS, posts);
                  renderPosts();
              }
          }
      })
      document.querySelectorAll('[data-edit]').forEach(btn=>{
          btn.onclick = ()=>{
              const id = btn.dataset.edit;
              const post = posts.find(p=>p.id===id);
              if(!post) return;
              editText.value=post.text; editImageUrl.value=post.image||'';
              editPopup.classList.remove('hidden');
              saveEdit.onclick = ()=>{
                  post.text = editText.value; post.image=editImageUrl.value;
                  save(STORAGE.POSTS, posts);
                  editPopup.classList.add('hidden');
                  renderPosts();
              }
          }
      })
  }

  // Edit Popup Cancel
  cancelEdit.addEventListener('click', ()=>{ editPopup.classList.add('hidden'); })

  // Search & Sort
  globalSearch.addEventListener('input', renderPosts);
  globalSort.addEventListener('change', renderPosts);

  // Emoji buttons
  document.querySelectorAll('.emoji').forEach(btn=>{
      btn.onclick=()=>{composerText.value+=btn.textContent; composerText.focus();}
  })
});