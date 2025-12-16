

document.addEventListener('DOMContentLoaded', async () => {
  // ==== Supabase Setup ====
  const supabaseUrl = 'https://pcnhhgurbmskmbivmdhl.supabase.co';
  const supabaseKey = 'sb_publishable_zLPazDd7LIo7pVmgDzXXHA_JSEk_J2V';
  window.supabase = supabase.createClient(supabaseUrl, supabaseKey);

  // ==== Session Name Handling ====
  let username = '';
  const nameModal = document.getElementById('nameModal');
  const appDiv = document.getElementById('app');

  document.getElementById('nameSubmit').onclick = async () => {
    const input = document.getElementById('usernameInput').value.trim();
    if (!input) return;
    
    // Check if user is kicked
    const { data: kicks } = await supabase.from('kicked_users')
      .select('*')
      .eq('name', input)
      .gte('expires_at', new Date().toISOString());
    
    if (kicks && kicks.length) {
      alert(`You are kicked until ${new Date(kicks[0].expires_at).toLocaleString()}\nReason: ${kicks[0].reason}`);
      return;
    }

    username = input;
    nameModal.style.display = 'none';
    appDiv.style.display = 'block';
    loadMessages();
    loadBottles();
    loadPolls();
  };

  // ==== Admin Panel ====
  const adminPassword = 'supersecret123';
  let isAdmin = false;

  document.getElementById('adminBtn').onclick = () => {
    const pwd = prompt("Enter Admin Password:");
    if (pwd === adminPassword) {
      isAdmin = true;
      alert("Admin unlocked!");
      document.getElementById('adminPanel').style.display = 'block';
      showAdminControls();
    } else alert("Wrong password!");
  };

  function showAdminControls() {
    ['messages','bottles','polls'].forEach(sec=>{
      const container = document.getElementById(sec);
      [...container.children].forEach(el=>{
        addAdminDeleteButton(el,sec);
      });
    });
  }

  function addAdminDeleteButton(el,table){
    if(el.querySelector('.adminDel')) return;
    const btn = document.createElement('button');
    btn.textContent='❌';
    btn.className='adminDel';
    btn.style.marginLeft='10px';
    btn.onclick = async () => {
      const id = el.dataset.id;
      await supabase.from(table).delete().eq('id',id);
      el.remove();
    };
    el.appendChild(btn);
  }

  // ==== Simple Censoring ====
  let bannedWords = ["badword1","badword2","curse"];
  function censor(text){
    bannedWords.forEach(word=>{
      const regex = new RegExp(word,'gi');
      text = text.replace(regex,'****');
    });
    return text;
  }

  // ==== Messages ====
  async function loadMessages(){
    const { data } = await supabase.from('messages').select().order('created_at',{ascending:true});
    const container = document.getElementById('messages');
    container.innerHTML='';
    data.forEach(msg=>{
      const div = document.createElement('div');
      div.className='message fade-in';
      div.dataset.id = msg.id;
      div.textContent=`${msg.name}: ${msg.content}`;
      if(isAdmin) addAdminDeleteButton(div,'messages');
      container.appendChild(div);
    });
  }

  document.getElementById('sendMsg').onclick = async () => {
    let text = document.getElementById('chatInput').value.trim();
    if(!text) return;
    text = censor(text);
    await supabase.from('messages').insert({name:username,content:text});
    document.getElementById('chatInput').value='';
    loadMessages();
  };

  // ==== Bottles ====
  async function loadBottles(){
    const { data } = await supabase.from('bottles').select().order('created_at',{ascending:false});
    const container = document.getElementById('bottles');
    container.innerHTML='';
    data.forEach(b=>{
      const div = document.createElement('div');
      div.className='bottle fade-in';
      div.dataset.id = b.id;
      div.textContent=`${b.name}: ${b.content}`;
      if(isAdmin) addAdminDeleteButton(div,'bottles');
      container.appendChild(div);
    });
  }

  document.getElementById('sendBottle').onclick = async () => {
    let text = document.getElementById('bottleInput').value.trim();
    if(!text) return;
    text = censor(text);
    const expireAt = new Date(Date.now()+5*60*1000); // 5 min
    await supabase.from('bottles').insert({name:username,content:text,expire_at:expireAt.toISOString()});
    document.getElementById('bottleInput').value='';
    loadBottles();
  };

  // ==== Polls ====
  async function loadPolls(){
    const { data } = await supabase.from('polls').select().order('created_at',{ascending:false});
    const container = document.getElementById('polls');
    container.innerHTML='';
    data.forEach(p=>{
      const div = document.createElement('div');
      div.className='poll fade-in';
      div.dataset.id = p.id;
      div.innerHTML=`<strong>${p.name}:</strong> ${p.question}<br>`+
        p.options.map((o,i)=>`<button onclick="vote('${p.id}',${i})">${o.text} (${o.votes})</button>`).join(' ');
      if(isAdmin) addAdminDeleteButton(div,'polls');
      container.appendChild(div);
    });
  }

  document.getElementById('createPoll').onclick = async () => {
    let question = document.getElementById('pollQuestion').value.trim();
    let options = document.getElementById('pollOptions').value.trim().split(',').map(o=>({text:o.trim(),votes:0}));
    if(!question || options.length<2) return;
    question = censor(question);
    await supabase.from('polls').insert({name:username,question,options});
    document.getElementById('pollQuestion').value='';
    document.getElementById('pollOptions').value='';
    loadPolls();
  };

  window.vote = async (pollId,index)=>{
    const { data } = await supabase.from('polls').select().eq('id',pollId).single();
    let options = data.options;
    options[index].votes+=1;
    await supabase.from('polls').update({options}).eq('id',pollId);
    loadPolls();
  };

  // ==== Banned Words Admin ====
  document.getElementById('addWordBtn').onclick = async () => {
    if(!isAdmin) return;
    const word = document.getElementById('newBannedWord').value.trim();
    if(!word) return;
    await supabase.from('banned_words').insert({word,added_by:'admin'});
    bannedWords.push(word);
    document.getElementById('newBannedWord').value='';
  };

  document.getElementById('removeWordBtn').onclick = async () => {
    if(!isAdmin) return;
    const word = document.getElementById('removeBannedWordInput').value.trim();
    if(!word) return;
    await supabase.from('banned_words').delete().eq('word',word);
    bannedWords = bannedWords.filter(w=>w!==word);
    document.getElementById('removeBannedWordInput').value='';
  };

  // ==== Kick Users Admin ====
  document.getElementById('kickUserBtn').onclick = async () => {
    if(!isAdmin) return;
    const name = document.getElementById('kickUserName').value.trim();
    const mins = parseInt(document.getElementById('kickDuration').value);
    const reason = document.getElementById('kickReason').value.trim()||'No reason';
    if(!name||!mins) return;
    const expires = new Date(Date.now()+mins*60000);
    await supabase.from('kicked_users').insert({name,reason,expires_at:expires.toISOString(),added_by:'admin'});
    document.getElementById('kickUserName').value='';
    document.getElementById('kickDuration').value='';
    document.getElementById('kickReason').value='';
    alert(`${name} kicked for ${mins} min`);
  };

  // ==== Auto-refresh ====
  setInterval(()=>{loadMessages(); loadBottles(); loadPolls();},5000);

});
