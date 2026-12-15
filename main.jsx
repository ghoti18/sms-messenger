import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MessageSquare, Send, RefreshCw, Inbox, Mail, Smartphone, Search, CheckCircle2, AlertCircle } from 'lucide-react';
import './style.css';

const API = 'http://localhost:5000/api';
function App() {
  const [messages,setMessages] = useState([]);
  const [phone,setPhone] = useState('');
  const [body,setBody] = useState('');
  const [filter,setFilter] = useState('all');
  const [search,setSearch] = useState('');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [device,setDevice] = useState(null);

  async function refresh() {
    setBusy(true); setError('');
    try {
      const [msgRes,devRes] = await Promise.all([fetch(`${API}/messages`),fetch(`${API}/devices`)]);
      const msgData = await msgRes.json(); const devData = await devRes.json();
      if (!msgRes.ok) throw new Error(msgData.error || 'Could not load messages.');
      if (!devRes.ok) throw new Error(devData.error || 'Could not load device.');
      setMessages(msgData.messages || []);
      setDevice((devData.devices || []).find(d=>d.isDefault) || (devData.devices || [])[0] || null);
      setNotice(`Synced ${msgData.synced || 0} message(s) from TextBee.`);
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }

  useEffect(()=>{ refresh(); const t=setInterval(refresh,20000); return ()=>clearInterval(t); },[]);

  async function send(e) {
    e.preventDefault(); setError(''); setNotice('');
    if (!phone.trim() || !body.trim()) return setError('Enter a phone number and message.');
    setBusy(true);
    try {
      const r=await fetch(`${API}/messages/send`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone,message:body})});
      const data=await r.json();
      if(!r.ok) throw new Error(data.error || 'SMS send failed.');
      setNotice(data.message || 'SMS accepted by TextBee. Delivery is not yet confirmed.');
      setBody('');
      await refresh();
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }

  const filtered=useMemo(()=>messages.filter(m=>{
    const matches=filter==='all'||m.direction===filter;
    const q=search.toLowerCase();
    return matches && (!q || `${m.phone} ${m.message}`.toLowerCase().includes(q));
  }),[messages,filter,search]);

  return <div className="app">
    <header><div className="brand"><div className="logo"><MessageSquare/></div><div><h1>SMS Messenger</h1><p>TextBee-powered messaging</p></div></div>
      <button className="refresh" onClick={refresh} disabled={busy}><RefreshCw size={17} className={busy?'spin':''}/> Refresh</button>
    </header>
    <main>
      <section className="status"><div className="phoneicon"><Smartphone/></div><div className="statuscopy"><b>{device?.name || 'TextBee device'}</b><span>{device ? (device.enabled ? 'Device registered' : 'Device disabled') : 'Checking device connection…'}</span></div><span className={`pill ${device?.enabled?'online':'offline'}`}><i/> {device?.enabled?'Device found':'Not confirmed'}</span></section>
      {device && !device.receiveSMSEnabled && <div className="warning"><AlertCircle size={18}/> Incoming SMS forwarding is off. Enable <b>Receive SMS</b> in the TextBee Android app settings.</div>}
      {notice && <div className="notice"><CheckCircle2 size={18}/>{notice}</div>}
      {error && <div className="error"><AlertCircle size={18}/>{error}</div>}
      <div className="layout">
        <section className="panel compose"><div className="paneltitle"><Send size={18}/><h2>New message</h2></div>
          <form onSubmit={send}><label>Recipient phone number</label><input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+639XXXXXXXXX" />
            <label>Message</label><textarea value={body} onChange={e=>setBody(e.target.value)} placeholder="Type your SMS message..." rows="5" maxLength="9000"/>
            <div className="formfoot"><span>{body.length} characters</span><button className="send" disabled={busy}><Send size={16}/> Send SMS</button></div>
          </form><p className="hint">Messages are sent through the SIM in your connected Android phone. Carrier charges may apply.</p>
        </section>
        <section className="panel inbox"><div className="paneltitle"><Inbox size={18}/><h2>Message history</h2><span className="count">{filtered.length}</span></div>
          <div className="tools"><div className="search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search number or message"/></div>
            <div className="tabs">{['all','received','sent'].map(x=><button key={x} className={filter===x?'active':''} onClick={()=>setFilter(x)}>{x==='all'?'All':x==='received'?'Inbox':'Sent'}</button>)}</div></div>
          <div className="messages">{filtered.length===0?<div className="empty"><Mail size={30}/><b>No messages yet</b><span>Send a text or refresh to retrieve incoming SMS.</span></div>:filtered.map(m=><article className="msg" key={m.id}><div className={`avatar ${m.direction}`}>{m.direction==='received'?'↙':'↗'}</div><div className="msgcontent"><div className="msghead"><b>{m.phone || 'Unknown number'}</b><span>{m.direction==='received'?'Received':'Sent'} · {new Date(m.created_at).toLocaleString()}</span></div><p>{m.message}</p><small>{m.status}</small></div></article>)}</div>
        </section>
      </div>
    </main>
    <footer>SMS Messenger · React + Express + SQLite · Incoming messages sync every 20 seconds</footer>
  </div>
}
createRoot(document.getElementById('root')).render(<App/>);
