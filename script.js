(() => {
  const cfg = window.SITE_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const audio = $("audio"), video = $("background-video");
  const stage = $("stage"), enterScreen = $("enter-screen");
  $("username").textContent = cfg.username || "Abu";
  $("full-name").textContent = cfg.fullName || "Abdullah Azam";
  $("bio").textContent = cfg.bio || "";
  document.title = cfg.pageTitle || `${cfg.username || "Abu"} — after dark`;
  $("avatar").src = cfg.avatar || "assets/avatar.jpg";
  $("track-title").textContent = cfg.track?.title || "Untitled";
  $("track-artist").textContent = cfg.track?.artist || "";
  $("cover").src = cfg.track?.cover || "assets/cover.jpg";
  const tracks = cfg.tracks?.length ? cfg.tracks : [cfg.track || {title:"A little night music",artist:"Add your favourite track",file:"assets/music.mp3"}];
  let trackIndex = 0;
  function loadTrack(index, autoplay = false) { trackIndex = (index + tracks.length) % tracks.length; const t = tracks[trackIndex]; audio.src = t.file; $("track-title").textContent=t.title||"Untitled"; $("track-artist").textContent=t.artist||""; $("track-count").textContent=`${String(trackIndex+1).padStart(2,"0")} / ${String(tracks.length).padStart(2,"0")}`; $("avatar").closest(".avatar-wrap")?.classList.toggle("reverse", trackIndex % 2 === 1); if(t.cover) $("cover").src=t.cover; audio.load(); if(autoplay) audio.play().catch(()=>{}); }
  loadTrack(Math.floor(Math.random() * tracks.length));
  let userPaused = false;
  const startAutoplay = () => { if (userPaused || !audio.paused) return; audio.play().then(() => setPlaying(true)).catch(() => {}); };
  startAutoplay();
  ["pointerdown", "keydown", "touchstart"].forEach(eventName => window.addEventListener(eventName, startAutoplay, { once: true, passive: true }));
  if (cfg.backgroundVideo) video.querySelector("source").src = cfg.backgroundVideo;
  video.load();

  const fallback = () => video.style.display = "none";
  video.addEventListener("error", fallback);
  $("avatar").addEventListener("error", () => { $("avatar").src = "assets/avatar.jpg"; });
  $("cover").addEventListener("error", () => { if (!$("cover").src.endsWith("/cover.jpg")) $("cover").src = "assets/cover.jpg"; });

  const icon = {discord:"◈",instagram:"◎",github:"⌘"};
  $("socials").innerHTML = (cfg.socials || []).map(s =>
    `<a class="social-link" href="${s.url}" target="_blank" rel="noopener noreferrer">${icon[s.icon] || "↗"} &nbsp;${s.label}</a>`
  ).join("");

  const discordId = (cfg.socials || []).find(s => s.icon === "discord")?.url.match(/users\/(\d+)/)?.[1];
  async function updateDiscord() {
    if (!discordId) return;
    try {
      const res = await fetch(`https://api.lanyard.rest/v1/users/${discordId}`);
      const json = await res.json(); const p = json.data;
      if (!p) { $("discord-activity").textContent = "Join Lanyard to connect"; return; }
      const u = p.discord_user; const avatar = u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128` : `https://cdn.discordapp.com/embed/avatars/${Number(u.discriminator || 0) % 5}.png`;
      $("discord-avatar").src = avatar; $("discord-name").textContent = u.global_name || u.username;
      const activity = p.activities?.find(a => a.type !== 4) || p.activities?.[0];
      $("discord-activity").textContent = activity ? `${activity.name}${activity.details ? ` · ${activity.details}` : ""}` : (p.discord_status === "offline" ? "Offline" : "Online");
      $("discord-dot").className = `discord-dot ${p.discord_status || "offline"}`;
    } catch { $("discord-activity").textContent = "Status unavailable"; }
  }
  updateDiscord(); setInterval(updateDiscord, 30000);

  let entered = true, audioContext, analyser, source, data;
  const canvas = $("visualizer"), ctx = canvas.getContext("2d");
  function resizeCanvas(){const dpr=Math.min(devicePixelRatio||1,2);canvas.width=canvas.clientWidth*dpr;canvas.height=canvas.clientHeight*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
  resizeCanvas(); addEventListener("resize",resizeCanvas);
  function draw(){
    requestAnimationFrame(draw);
    const w=canvas.clientWidth,h=canvas.clientHeight;ctx.clearRect(0,0,w,h);
    const bars=48, gap=3, bw=(w-gap*(bars-1))/bars;
    for(let i=0;i<bars;i++){
      let v=data?data[Math.floor(i*data.length/bars)]/255:0.035+Math.abs(Math.sin(i*.48))*.025;
      const bh=Math.max(2,v*h*.9), x=i*(bw+gap);
      const grad=ctx.createLinearGradient(0,h/2-bh/2,0,h/2+bh/2);
      grad.addColorStop(0,"rgba(218,151,176,.95)");grad.addColorStop(1,"rgba(91,30,53,.5)");
      ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(x,(h-bh)/2,bw,bh,2);ctx.fill();
    }
  } draw();
  function setupAnalyser(){
    if(audioContext)return;
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    audioContext=new AC();analyser=audioContext.createAnalyser();analyser.fftSize=128;
    source=audioContext.createMediaElementSource(audio);source.connect(analyser);analyser.connect(audioContext.destination);
    data=new Uint8Array(analyser.frequencyBinCount);
    const tick=()=>{if(analyser){analyser.getByteFrequencyData(data);requestAnimationFrame(tick)}};tick();
  }
  function setPlaying(playing){
    $("play").classList.toggle("paused",!playing);
    $("play").innerHTML=playing?'<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg>':'<svg viewBox="0 0 24 24"><path d="M8 5.8c0-.8.9-1.3 1.6-.9l9 5.2a1 1 0 0 1 0 1.8l-9 5.2c-.7.4-1.6-.1-1.6-.9V5.8Z"/></svg>';
    $("equalizer").classList.toggle("playing",playing);
  }
  async function toggleAudio(){
    setupAnalyser();if(audioContext?.state==="suspended")await audioContext.resume();
    if(audio.paused){try{await audio.play();setPlaying(true)}catch(e){setPlaying(false);console.warn("Add a valid music file at",audio.src)}}else{audio.pause();setPlaying(false)}
  }
  $("play").addEventListener("click", async (event)=>{ event.preventDefault(); event.stopPropagation(); try { if(audio.paused){ userPaused=false; if(audioContext?.state === "suspended") await audioContext.resume(); await audio.play(); setPlaying(true); } else { userPaused=true; audio.pause(); setPlaying(false); } } catch(error) { console.warn("Playback could not start", error); } });
  let savedVolume = audio.volume || .7;
  const updateMuteIcon = muted => { $("sound-toggle").innerHTML = '<span class="sound-symbol">♫</span>'; $("sound-toggle").classList.toggle("is-muted", muted); $("sound-toggle").setAttribute("aria-label", muted ? "Unmute music" : "Mute music"); $("sound-toggle").setAttribute("aria-pressed", String(muted)); };
  $("sound-toggle").addEventListener("click", (event)=>{ event.preventDefault(); event.stopPropagation(); if(audio.muted || audio.volume === 0){ audio.muted=false; audio.volume=savedVolume || .7; } else { savedVolume=audio.volume; audio.muted=true; } updateMuteIcon(audio.muted || audio.volume===0); });
  updateMuteIcon(false);
  $("next").addEventListener("click", async (event) => { event.preventDefault(); event.stopPropagation(); userPaused=false; loadTrack(trackIndex + 1, true); });
  $("enter")?.addEventListener("click",async()=>{
    if(entered)return;entered=true;enterScreen.classList.add("dismissed");stage.classList.add("visible");stage.setAttribute("aria-hidden","false");
    try{video.play()}catch(e){} await toggleAudio();
  });
  document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !entered) $("enter").click(); });
  audio.addEventListener("error", () => { $("track-artist").textContent = "Add assets/music.mp3 to enable playback"; setPlaying(false); });
  audio.addEventListener("play",()=>setPlaying(true));audio.addEventListener("pause",()=>setPlaying(false));
  audio.addEventListener("ended", () => { loadTrack(Math.floor(Math.random() * tracks.length), true); });
  const fmt=t=>{if(!Number.isFinite(t))return"0:00";return`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,"0")}`};
  audio.addEventListener("loadedmetadata",()=>{$("duration").textContent=fmt(audio.duration)});
  audio.addEventListener("timeupdate",()=>{if(!audio.duration)return;$("seek").value=audio.currentTime/audio.duration*100;$("current-time").textContent=fmt(audio.currentTime)});
  $("seek").addEventListener("input",e=>{if(audio.duration)audio.currentTime=(Number(e.target.value)/100)*audio.duration});
  $("volume").addEventListener("input",e=>audio.volume=Number(e.target.value));audio.volume=.7;
})();
