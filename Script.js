
  // ===== Util tanggal (format: "Rabu, 13-08-25") =====
  const hariID = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
  function pad2(n){ return String(n).padStart(2,'0'); }
  function twoDigitYear(y){ return pad2(y % 100); }
  function formatToday(d=new Date()){
    return `${hariID[d.getDay()]}, ${pad2(d.getDate())}-${pad2(d.getMonth()+1)}-${twoDigitYear(d.getFullYear())}`;
  }
  function tickToday(){ document.getElementById('today').textContent = formatToday(); }
  tickToday(); setInterval(tickToday, 60_000);

  // ===== State & persistence (front-end) =====
  let todos = JSON.parse(localStorage.getItem('todos_v1')||'[]');
  let sortAsc = JSON.parse(localStorage.getItem('sortAsc')||'true');
  const el = {
    input: document.getElementById('todoInput'),
    add: document.getElementById('addBtn'),
    sort: document.getElementById('sortBtn'),
    list: document.getElementById('list'),
    empty: document.getElementById('emptyState'),
    error: document.getElementById('error'),
    modal: document.getElementById('modalBackdrop'),
    modalCancel: document.getElementById('cancelDelete'),
    modalConfirm: document.getElementById('confirmDelete'),
    modalText: document.getElementById('modalText'),
  };

  // ===== Back-end sync (contoh payload rapi) =====
  async function syncBackend(event){
    /*
      Payload akan dikirim ke /api/todos (POST) dalam format berikut:
      {
        "timestamp": "2025-08-22T13:00:00.000Z",
        "event": "add" | "delete" | "toggle" | "sort",
        "item": { "id": "string", "text": "string", "completed": boolean, "createdAt": ISOString },
        "all": [ {id, text, completed, createdAt}, ... ]
      }
      → Ganti URL sesuai server Anda. Bila server tidak tersedia, operasi akan diabaikan (tidak error ke user).
    */
    const payload = {
      timestamp: new Date().toISOString(),
      event: event.type,
      item: event.item || null,
      all: todos,
    };
    try{
      await fetch('/api/todos',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify(payload),
        keepalive: true,
      });
    }catch(err){
      // fallback diam-diam agar UI tetap mulus
      console.debug('Sync backend gagal (diabaikan):', err);
    }
  }

  // ===== Rendering =====
  function render(){
    // urutkan
    todos.sort((a,b)=> a.text.localeCompare(b.text,'id',{sensitivity:'base'}) * (sortAsc?1:-1));

    el.list.innerHTML='';
    if(todos.length===0){ el.empty.style.display='block'; return; }
    el.empty.style.display='none';

    for(const t of todos){
      const li = document.createElement('li');
      li.className='todo';
      li.dataset.id = t.id;

      const cb = document.createElement('input');
      cb.type='checkbox'; cb.checked = !!t.completed; cb.title='Centang jika selesai';
      cb.addEventListener('change', ()=> toggleDone(t.id));

      const span = document.createElement('span');
      span.className = 'todo-text' + (t.completed?' done':'');
      span.textContent = t.text;

      const del = document.createElement('button');
      del.className = 'icon'; del.setAttribute('aria-label','Hapus to do'); del.title='Hapus';
      del.textContent='🗑️';
      del.addEventListener('click', ()=> promptDelete(t.id, t.text));

      li.append(cb, span, del);
      el.list.appendChild(li);
    }

    localStorage.setItem('todos_v1', JSON.stringify(todos));
    localStorage.setItem('sortAsc', JSON.stringify(sortAsc));
    el.sort.title = sortAsc? 'Urutkan A→Z' : 'Urutkan Z→A';
  }

  // ===== Actions =====
  function addTodo(){
    const text = (el.input.value || '').trim();
    // Validasi: tidak boleh kosong
    if(!text){
      el.error.textContent = 'Teks to do tidak boleh kosong.';
      el.input.focus();
      return;
    }
    el.error.textContent='';

    const item = {
      id: String(Date.now()) + Math.random().toString(36).slice(2,7),
      text,
      completed:false,
      createdAt: new Date().toISOString(),
    };
    todos.push(item);
    el.input.value='';
    render();
    syncBackend({type:'add', item});
  }

  function toggleDone(id){
    const t = todos.find(x=>x.id===id);
    if(!t) return;
    t.completed = !t.completed;
    render();
    syncBackend({type:'toggle', item:t});
  }

  let pendingDelete = null;
  function promptDelete(id, text){
    pendingDelete = id;
    el.modalText.textContent = `Anda yakin ingin menghapus: \"${text}\"?`;
    el.modal.style.display='flex';
    el.modal.setAttribute('aria-hidden','false');
  }
  function cancelDelete(){
    pendingDelete=null;
    el.modal.style.display='none';
    el.modal.setAttribute('aria-hidden','true');
  }
  function confirmDelete(){
    if(!pendingDelete) return cancelDelete();
    const idx = todos.findIndex(x=>x.id===pendingDelete);
    const item = idx>-1? todos[idx]: null;
    if(idx>-1) todos.splice(idx,1);
    cancelDelete();
    render();
    if(item) syncBackend({type:'delete', item});
  }

  function toggleSort(){
    sortAsc = !sortAsc; render();
    syncBackend({type:'sort', item:null});
  }

  // ===== Wire up =====
  el.add.addEventListener('click', addTodo);
  el.input.addEventListener('keydown', (e)=>{ if(e.key==='Enter') addTodo(); });
  el.sort.addEventListener('click', toggleSort);
  el.modalCancel.addEventListener('click', cancelDelete);
  el.modalConfirm.addEventListener('click', confirmDelete);

  render();
