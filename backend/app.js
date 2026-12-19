
const express=require('express'),cors=require('cors'),crypto=require('crypto');
const app=express(); app.use(cors()); app.use(express.json({limit:'3mb'}));
const SECRET=process.env.JWT_SECRET||'dev-secret-change-in-production';
// --- Password hashing (scrypt) + tiny JWT (HMAC) : no extra deps ---
const hash=p=>{const s=crypto.randomBytes(16).toString('hex');return s+':'+crypto.scryptSync(p,s,64).toString('hex')};
const verify=(p,h)=>{const[s,x]=h.split(':');return crypto.timingSafeEqual(Buffer.from(x,'hex'),crypto.scryptSync(p,s,64))};
const sign=u=>{const b=Buffer.from(JSON.stringify({id:u.id,username:u.username,exp:Date.now()+7*864e5})).toString('base64url');return b+'.'+crypto.createHmac('sha256',SECRET).update(b).digest('base64url')};
const auth=(req,res,next)=>{try{const t=(req.headers.authorization||'').replace('Bearer ','');const[b,s]=t.split('.');if(crypto.createHmac('sha256',SECRET).update(b).digest('base64url')!==s)throw 0;req.user=JSON.parse(Buffer.from(b,'base64url'));if(req.user.exp<Date.now())throw 0;next()}catch{res.status(401).json({error:'Please login first'})}};
// --- Storage: MongoDB Atlas when MONGODB_URI is set (only 2 collections: users, posts),
//     otherwise an in-memory store so the live demo runs anywhere. ---
let store;
if(process.env.MONGODB_URI){
  const mongoose=require('mongoose'); mongoose.connect(process.env.MONGODB_URI);
  const User=mongoose.model('User',new mongoose.Schema({username:{type:String,unique:true},email:{type:String,unique:true},password:String},{timestamps:true}));
  const Post=mongoose.model('Post',new mongoose.Schema({username:String,text:String,image:String,likes:[String],comments:[{username:String,text:String,createdAt:{type:Date,default:Date.now}}]},{timestamps:true}));
  const norm=p=>({id:String(p._id),username:p.username,text:p.text,image:p.image,likes:p.likes,comments:p.comments,createdAt:p.createdAt});
  store={findUser:q=>User.findOne(q),createUser:async d=>{const u=await User.create(d);return{id:String(u._id),...d}},
    listPosts:async(skip,limit)=>{const[items,total]=await Promise.all([Post.find().sort({createdAt:-1}).skip(skip).limit(limit),Post.countDocuments()]);return{items:items.map(norm),total}},
    createPost:async d=>norm(await Post.create(d)),getPost:async id=>{const p=await Post.findById(id).catch(()=>null);return p?{doc:p,...norm(p)}:null},
    savePost:async p=>{p.doc.likes=p.likes;p.doc.comments=p.comments;await p.doc.save()}};
}else{
  const users=[{id:'u1',username:'kailash',email:'demo@3w.social',password:hash('demo1234')}];
  let posts=[{id:'p2',username:'kailash',text:'Built this mini social feed for the 3W Full Stack Round 1 task — React + Express + MongoDB. Try liking and commenting!',image:'',likes:['kailash'],comments:[{username:'kailash',text:'Welcome! Signup and create your first post.',createdAt:new Date()}],createdAt:new Date()},
             {id:'p1',username:'taskplanet-fan',text:'Clean feed, instant likes, comments with usernames — exactly like a social page should feel.',image:'',likes:[],comments:[],createdAt:new Date(Date.now()-36e5)}];
  store={findUser:async q=>users.find(u=>u.email===q.email||u.username===q.username),
    createUser:async d=>{const u={id:'u'+Date.now(),...d};users.push(u);return u},
    listPosts:async(skip,limit)=>({items:posts.slice(skip,skip+limit),total:posts.length}),
    createPost:async d=>{const p={id:'p'+Date.now(),likes:[],comments:[],createdAt:new Date(),...d};posts.unshift(p);return p},
    getPost:async id=>posts.find(p=>p.id===id)||null,savePost:async()=>{}};
}
const pub=u=>({id:u.id,username:u.username,email:u.email});
app.get('/api/health',(req,res)=>res.json({ok:true,db:process.env.MONGODB_URI?'mongodb':'in-memory-demo'}));
app.post('/api/auth/signup',async(req,res)=>{const{username,email,password}=req.body||{};
  if(!username||!email||!password||password.length<6)return res.status(400).json({error:'Username, email and 6+ char password required'});
  if(await store.findUser({email:email.toLowerCase()})||await store.findUser({username}))return res.status(409).json({error:'Username or email already exists'});
  const u=await store.createUser({username,email:email.toLowerCase(),password:hash(password)});
  res.status(201).json({token:sign(u),user:pub(u)})});
app.post('/api/auth/login',async(req,res)=>{const{email,password}=req.body||{};const u=await store.findUser({email:(email||'').toLowerCase()});
  if(!u||!verify(password||'',u.password))return res.status(401).json({error:'Invalid email or password'});
  res.json({token:sign({id:u.id||String(u._id),username:u.username}),user:pub({id:u.id||String(u._id),username:u.username,email:u.email})})});
app.get('/api/posts',async(req,res)=>{const page=Math.max(1,+req.query.page||1),limit=Math.min(20,+req.query.limit||5);
  const{items,total}=await store.listPosts((page-1)*limit,limit);
  res.json({posts:items,page,totalPages:Math.max(1,Math.ceil(total/limit)),total})});
app.post('/api/posts',auth,async(req,res)=>{const{text='',image=''}=req.body||{};
  if(!text.trim()&&!image)return res.status(400).json({error:'Add text or an image'});
  res.status(201).json(await store.createPost({username:req.user.username,text:text.trim(),image}))});
app.post('/api/posts/:id/like',auth,async(req,res)=>{const p=await store.getPost(req.params.id);if(!p)return res.status(404).json({error:'Post not found'});
  const i=p.likes.indexOf(req.user.username); i>=0?p.likes.splice(i,1):p.likes.push(req.user.username); await store.savePost(p);
  res.json({likes:p.likes,liked:i<0})});
app.post('/api/posts/:id/comments',auth,async(req,res)=>{const p=await store.getPost(req.params.id);if(!p)return res.status(404).json({error:'Post not found'});
  const text=(req.body?.text||'').trim(); if(!text)return res.status(400).json({error:'Comment cannot be empty'});
  const c={username:req.user.username,text,createdAt:new Date()}; p.comments.push(c); await store.savePost(p); res.status(201).json(c)});
module.exports=app;
