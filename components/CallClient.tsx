'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Room,RoomEvent,Track} from 'livekit-client';
type Match={state:'idle'|'waiting'|'matched';callId?:string};
type CallStatus={status:string;accepted:boolean;noticeVersion:string};
async function post<T>(url:string,body:object):Promise<T> {
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const data=await r.json();if(!r.ok) throw new Error(data.error || 'Request failed.');return data as T;
}
export default function CallClient() {
 const [match,setMatch]=useState<Match>({state:'idle'}),[call,setCall]=useState<CallStatus|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[connected,setConnected]=useState(false),[muted,setMuted]=useState(false),[agree,setAgree]=useState(false);
 const room=useRef<Room|null>(null),audio=useRef<HTMLDivElement>(null),joining=useRef(false);
 const refresh=useCallback(async()=>{
  const m=await post<Match>('/api/matching',{action:'status'});setMatch(m);
  if(m.callId) setCall(await post<CallStatus>(`/api/calls/${m.callId}/lifecycle`,{action:'status'})); else setCall(null);
 },[]);
 useEffect(()=>{let running=true;const update=()=>{void refresh().catch(e=>{if(running)setError(e.message);});};update();const timer=setInterval(update,2500);return()=>{running=false;clearInterval(timer);void room.current?.disconnect();room.current=null;};},[refresh]);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Something went wrong.');}finally{setBusy(false);}};
 const joinAudio=async()=>{
  if(!match.callId || joining.current || room.current) return;joining.current=true;
  const r=new Room({adaptiveStream:true});room.current=r;
  try {
   r.on(RoomEvent.TrackSubscribed,(track)=>{if(track.kind===Track.Kind.Audio && audio.current) audio.current.appendChild(track.attach());});
   r.on(RoomEvent.TrackUnsubscribed,track=>{track.detach().forEach(el=>el.remove());});
   r.on(RoomEvent.Disconnected,()=>{setConnected(false);room.current=null;});
   const {url,token}=await post<{url:string;token:string}>(`/api/calls/${match.callId}/token`,{});
   await r.connect(url,token);await r.localParticipant.setMicrophoneEnabled(true);setConnected(true);
  } catch(e) {await r.disconnect();room.current=null;throw e;} finally {joining.current=false;}
 };
 const end=async()=>{if(match.callId) await post(`/api/calls/${match.callId}/lifecycle`,{action:'end'});await room.current?.disconnect();room.current=null;setConnected(false);setAgree(false);await refresh();};
 useEffect(()=>{if((call?.status==='ENDED' || match.state!=='matched') && room.current) {void room.current.disconnect();room.current=null;}},[call?.status,match.state]);
 return <section className="status-card" aria-label="Conversation controls">
 <p role="status" aria-live="polite">{connected?'Connected to your private room. Waiting for translated audio.':match.state==='waiting'?'Searching for a compatible person…':match.state==='matched'?'A match is ready.':'Ready to find a match.'}</p>
 {error && <p role="alert">{error}</p>}
 {match.state==='idle' && <button className="button primary" disabled={busy} onClick={()=>void run(async()=>{setMatch(await post<Match>('/api/matching',{action:'join'}));await refresh();})}>Find a conversation</button>}
 {match.state==='waiting' && <button className="button" disabled={busy} onClick={()=>void run(async()=>{await post('/api/matching',{action:'cancel'});await refresh();})}>Cancel search</button>}
 {match.state==='matched' && call && <>
 <div className="notice"><h2>Audio processing notice</h2><p>Your microphone audio is sent through LiveKit to a translation worker. The worker sends speech audio and recognized text to Microsoft Azure Speech and Translator to recognize, translate, and synthesize speech for your conversation partner. The app is designed to deliver translated audio to the other person. The services process this information under their own terms; review those terms before use. Do not share sensitive information. You can stop the call and withdraw consent at any time.</p></div>
 {!call.accepted && <><p><label><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/> I agree to this audio processing for this call.</label></p><button className="button primary" disabled={!agree||busy} onClick={()=>void run(async()=>{await post(`/api/calls/${match.callId}/lifecycle`,{action:'accept',noticeVersion:call.noticeVersion,accepted:true});await refresh();})}>Accept and continue</button></>}
 {call.accepted && call.status==='PENDING' && <p>Waiting for the other person to accept.</p>}
 {call.accepted && ['CONSENTED','LIVE'].includes(call.status) && !connected && <button className="button primary" disabled={busy} onClick={()=>void run(joinAudio)}>Connect microphone</button>}
 {connected && <button className="button" disabled={busy} onClick={()=>void run(async()=>{const next=!muted;await room.current?.localParticipant.setMicrophoneEnabled(!next);setMuted(next);})}>{muted?'Unmute':'Mute'}</button>}
 {' '}<button className="button" disabled={busy} onClick={()=>void run(end)}>End call and withdraw consent</button>
 </>}
 <div ref={audio}/>
 </section>;
}
