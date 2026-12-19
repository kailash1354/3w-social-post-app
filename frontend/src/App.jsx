
import {useEffect,useState} from 'react';
const API=import.meta.env.VITE_API_URL||'';
const api=(path,opts={})=>fetch(API+path,{headers:{'Content-Type':'application/json',...(localStorage.token?{Authorization:'Bearer '+localStorage.token}:{})},...opts}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Something went wrong');return d});
const Avatar=({name})=><div className="avatar">{(name||'?')[0].toUpperCase()}</div>;
export default function App(){
  const [user,setUser]=useState(()=>JSON.parse(localStorage.user||'null'));
  const [posts,setPosts]=useState([]),[page,setPage]=useState(1),[totalPages,setTotalPages]=useState(1);
  const [mode,setMode]=useState('login'),[form,setForm]=useState({username:'',email:'',password:''});
  const [text,setText]=useState(''),[image,setImage]=useState(''),[comments,setComments]=useState({}),[open,setOpen]=useState({});
  const [msg,setMsg]=useState('');
  const load=async(p=1)=>{const d=await api(`/api/posts?page=${p}&limit=5`);setPosts(p===1?d.posts:[...posts,...d.posts]);setPage(p);setTotalPages(d.totalPages)};
  useEffect(()=>{load(1).catch(e=>setMsg(e.message))},[]);
  const authSubmit=async e=>{e.preventDefault();try{const d=await api('/api/auth/'+mode,{method:'POST',body:JSON.stringify(form)});
    localStorage.token=d.token;localStorage.user=JSON.stringify(d.user);setUser(d.user);setMsg('Welcome, '+d.user.username+'!')}catch(err){setMsg(err.message)}};
  const logout=()=>{localStorage.clear();setUser(null)};
  const pickImage=e=>{const f=e.target.files[0];if(!f)return;if(f.size>2e6)return setMsg('Image must be under 2MB');
    const r=new FileReader();r.onload=()=>setImage(r.result);r.readAsDataURL(f)};
  const createPost=async()=>{try{const p=await api('/api/posts',{method:'POST',body:JSON.stringify({text,image})});
    setPosts([p,...posts]);setText('');setImage('')}catch(e){setMsg(e.message)}};
  const like=async p=>{if(!user)return setMsg('Login to like posts');
    setPosts(posts.map(x=>x.id===p.id?{...x,likes:x.likes.includes(user.username)?x.likes.filter(u=>u!==user.username):[...x.likes,user.username]}:x)); // instant UI
    try{const d=await api(`/api/posts/${p.id}/like`,{method:'POST'});setPosts(ps=>ps.map(x=>x.id===p.id?{...x,likes:d.likes}:x))}catch(e){setMsg(e.message);load(1)}};
  const comment=async p=>{if(!user)return setMsg('Login to comment');const t=(comments[p.id]||'').trim();if(!t)return;
    try{const c=await api(`/api/posts/${p.id}/comments`,{method:'POST',body:JSON.stringify({text:t})});
    setPosts(posts.map(x=>x.id===p.id?{...x,comments:[...x.comments,c]}:x));setComments({...comments,[p.id]:''})}catch(e){setMsg(e.message)}};
  return <div className="app">
    <header><h1>3W Social</h1><span>Mini Social Post App</span>
      {user?<div className="who"><Avatar name={user.username}/><b>{user.username}</b><button onClick={logout}>Logout</button></div>:null}</header>
    {msg&&<p className="msg" onClick={()=>setMsg('')}>{msg}</p>}
    {!user&&<form className="card auth" onSubmit={authSubmit}>
      <h2>{mode==='login'?'Login':'Create account'}</h2>
      {mode==='signup'&&<input placeholder="Username" required value={form.username} onChange={e=>setForm({...form,username:e.target.value})}/>}
      <input placeholder="Email" type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
      <input placeholder="Password (6+ chars)" type="password" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
      <button className="primary">{mode==='login'?'Login':'Sign up'}</button>
      <button type="button" className="link" onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'New here? Create account':'Already have an account? Login'}</button>
      <small>Demo login: demo@3w.social / demo1234</small></form>}
    {user&&<section className="card composer"><div className="row"><Avatar name={user.username}/>
      <textarea placeholder={`What's on your mind, ${user.username}?`} value={text} onChange={e=>setText(e.target.value)}/></div>
      {image&&<img className="preview" src={image} alt="preview"/>}
      <div className="row spread"><label className="link">📷 Add image<input type="file" accept="image/*" hidden onChange={pickImage}/></label>
      <button className="primary" onClick={createPost}>Post</button></div></section>}
    <main>{posts.map(p=><article className="card" key={p.id}>
      <div className="row"><Avatar name={p.username}/><div><b>{p.username}</b><small>{new Date(p.createdAt).toLocaleString()}</small></div></div>
      {p.text&&<p className="post-text">{p.text}</p>}
      {p.image&&<img className="post-img" src={p.image} alt="post"/>}
      <div className="actions">
        <button className={user&&p.likes.includes(user.username)?'liked':''} onClick={()=>like(p)}>♥ {p.likes.length} Like</button>
        <button onClick={()=>setOpen({...open,[p.id]:!open[p.id]})}>💬 {p.comments.length} Comments</button></div>
      {p.likes.length>0&&<small>Liked by {p.likes.join(', ')}</small>}
      {open[p.id]&&<div className="comments">
        {p.comments.map((c,i)=><p key={i}><b>{c.username}</b> {c.text}</p>)}
        <div className="row"><input placeholder="Write a comment..." value={comments[p.id]||''}
          onChange={e=>setComments({...comments,[p.id]:e.target.value})} onKeyDown={e=>e.key==='Enter'&&comment(p)}/>
        <button className="primary" onClick={()=>comment(p)}>Send</button></div></div>}
    </article>)}
    {page<totalPages&&<button className="primary load" onClick={()=>load(page+1)}>Load more posts</button>}
    </main><footer>Built by Kailash Aghav · React + Express + MongoDB · 3W Round 1</footer></div>;
}
