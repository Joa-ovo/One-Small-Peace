(() => {
  "use strict";

  const root = document.getElementById("game");
  const oldFade = document.getElementById("fade");
  const TOTAL = 16;

  const state = {
    step: 0,
    sound: true,
    beforePhase: 0,
    dialogue: 0,
    pen: "",
    stills: [],
    bag: [],
    seen: new Set(),
    motherProgress: 0,
    scratch: 0,
    sky: "",
    ordinarySound: "",
    unnoticed: "",
    reply: "",
    routeComplete: false
  };

  let timers = [];
  let activeMedia = [];
  let audioCtx = null;
  let continuousNodes = [];
  let storyScore = null;
  let storyScoreTimer = null;

  const storyLabels = [
    "战争以前", "警报", "任务", "第一张照片", "第二张照片", "第三张照片",
    "放下相机", "教室", "回头", "母亲", "未寄出的信", "成为收件人",
    "回信", "Agent 护航", "等待送达", "重新看见", "两只鸟"
  ];

  const objects = [
    {
      id: "pen", icon: "╱", name: "快没墨的蓝色笔", image: "media/story/objects/blue-pen.png",
      x: 19, y: 56, r: -10,
      quote: "“真正的海应该比这个更远一点。”",
      detail: "他每画一张明信片，都要在纸角试一下颜色。最后几张，蓝色已经越来越淡。"
    },
    {
      id: "book", icon: "▤", name: "被灰弄脏的画本", image: "media/story/objects/sketchbook.png",
      x: 36, y: 67, r: 6,
      quote: "老师：“画一个你没有去过的地方。”",
      detail: "第一页写着 SAMIR。最后一页没有完成，海浪停在纸张中间。"
    },
    {
      id: "cards", icon: "▱", name: "未寄出的明信片", image: "media/story/objects/postcards.png",
      x: 56, y: 55, r: -4,
      quote: "“给世界另一边的人。”",
      detail: "收件人一栏每次都写着同一句话。邮局已经不在，但他从未停止写。"
    },
    {
      id: "key", icon: "⚿", name: "旧钥匙", image: "media/story/objects/old-key.png",
      x: 74, y: 65, r: 12,
      quote: "母亲：“钥匙还留着，门却不在那里了。”",
      detail: "萨米尔仍然把它叫作“家里的钥匙”，而不是一块没用的金属。"
    },
    {
      id: "marble", icon: "●", name: "玻璃弹珠", image: "media/story/objects/glass-marble.png",
      x: 84, y: 46, r: -7,
      quote: "莱拉：“输了的人明天帮我拿书包。”",
      detail: "萨米尔说：“可我们明天不上课。”妹妹回答：“那就等重新上课的时候。”"
    },
    {
      id: "leaf", icon: "⌇", name: "干枯的柠檬叶", image: "media/story/objects/lemon-leaf.png",
      x: 29, y: 39, r: 15,
      quote: "母亲：“别摘那一片，它还没长大。”",
      detail: "萨米尔只是想让画里多一点绿色。叶子后来被夹进画本，脆得像一小片旧地图。"
    }
  ];

  const letterPages = [
    {
      label: "TO A STRANGER",
      lines: [
        "你好，陌生人。",
        "如果你读到这里，说明这张卡片真的离开了我们。",
        "我不知道它经过了多少只手，也不知道你离我有多远。"
      ]
    },
    {
      label: "AT NIGHT",
      lines: [
        "晚上，我会数天花板震动了几次。",
        "有时我不敢睡，因为我怕醒来的时候，妹妹不在旁边。",
        "我也怕自己不会醒来。",
        "我不喜欢写这句话，可是我不想对陌生人撒谎：我害怕死。"
      ]
    },
    {
      label: "NOT A NUMBER",
      lines: [
        "如果我真的不在了，我最怕的不是别人忘记战争。",
        "我怕他们只记得一个数字。",
        "不知道那个数字也会画海、怕酸柠檬，会和妹妹抢一颗弹珠。",
        "我希望至少有一个人知道，我来过。"
      ]
    },
    {
      label: "IF TOMORROW COMES",
      lines: [
        "如果明天真的来了，我想回学校。",
        "新学校要有完整的窗户。老师可以把星期四的美术课写完。",
        "莱拉会在屋顶和我赛跑。妈妈会说我们踩坏了晾衣绳。",
        "我还想亲眼看一次海，看看它是不是和我的蓝色一样。"
      ]
    },
    {
      label: "ONE ORDINARY DAY",
      lines: [
        "我不知道这些事情会不会发生。",
        "我不知道邮局会不会回来，也不知道这张卡片会不会比我走得更远。",
        "所以我先把问题写在这里：你那里的天空是什么颜色？",
        "如果你愿意，请只告诉我一件普通的事。",
        "这样我就能想象，世界某个地方，普通的一天还在继续。"
      ]
    }
  ];

  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function clearScene() {
    timers.forEach(clearTimeout);
    timers = [];
    activeMedia.forEach(media => {
      try { media.pause(); media.currentTime = 0; } catch (_) {}
    });
    activeMedia = [];
    continuousNodes.forEach(node => {
      try { node.stop?.(); node.disconnect?.(); } catch (_) {}
    });
    continuousNodes = [];
  }

  function ensureAudio() {
    if (!state.sound) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx?.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function stopSadScore(fade = 1.2) {
    if (storyScoreTimer) {
      clearInterval(storyScoreTimer);
      storyScoreTimer = null;
    }
    if (!storyScore) return;
    const { gain, nodes } = storyScore;
    storyScore = null;
    try {
      const now = audioCtx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + fade);
      window.setTimeout(() => nodes.forEach(node => {
        try { node.stop?.(); node.disconnect?.(); } catch (_) {}
      }), Math.max(100, fade * 1000 + 80));
    } catch (_) {}
  }

  function startSadScore(mode = "opening") {
    if (!state.sound) return;
    stopSadScore(.08);
    const ctx = ensureAudio();
    if (!ctx) return;
    const master = ctx.createGain();
    master.gain.setValueAtTime(.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(mode === "letter" ? .24 : .19, ctx.currentTime + 1.8);
    master.connect(ctx.destination);
    const nodes = [];
    const drone = mode === "letter" ? [73.42, 110, 146.83] : [65.41, 98, 130.81];
    drone.forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = index === 0 ? "sine" : "triangle";
      osc.frequency.value = frequency;
      gain.gain.value = index === 0 ? .035 : .014;
      filter.type = "lowpass";
      filter.frequency.value = 520;
      osc.connect(filter).connect(gain).connect(master);
      osc.start();
      nodes.push(osc, gain, filter);
    });
    storyScore = { gain: master, nodes: [...nodes, master], mode };

    const melody = mode === "letter"
      ? [293.66, 261.63, 220, 196, 220, 174.61]
      : [261.63, 246.94, 196, 174.61, 196, 164.81];
    let note = 0;
    const playScoreNote = () => {
      if (!storyScore || !state.sound) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = melody[note % melody.length];
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(mode === "letter" ? .018 : .013, now + .08);
      gain.gain.exponentialRampToValueAtTime(.0001, now + 2.7);
      osc.connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + 2.8);
      note += 1;
    };
    playScoreNote();
    storyScoreTimer = window.setInterval(playScoreNote, mode === "letter" ? 3600 : 4100);
  }

  function tone(freq = 220, duration = .22, volume = .035, type = "sine", delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + .04);
  }

  function noise(duration = .35, volume = .025, lowpass = 1200, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length * .55);
    }
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    gain.gain.value = volume;
    src.buffer = buffer;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime + delay);
    src.stop(ctx.currentTime + delay + duration);
  }

  function paperSound() {
    noise(.18, .026, 2400);
    noise(.12, .017, 3900, .11);
  }

  function pencilSound() {
    noise(.42, .018, 4200);
    tone(120, .25, .008, "triangle");
  }

  function alertSound() {
    if (!state.sound) return;
    [0, .7, 1.4].forEach(d => {
      tone(620, .3, .027, "sawtooth", d);
      tone(420, .3, .018, "sawtooth", d + .32);
    });
  }

  function tinnitus() {
    tone(3150, 3.8, .025, "sine");
    tone(3070, 3.8, .011, "sine", .05);
  }

  function playAudio(src, volume = .35, loop = false) {
    if (!state.sound) return null;
    const media = new Audio(src);
    media.volume = volume;
    media.loop = loop;
    activeMedia.push(media);
    media.play().catch(() => {});
    return media;
  }

  function fadeMedia(media, target, duration = 2) {
    if (!media) return;
    const start = media.volume;
    const steps = 24;
    for (let i = 1; i <= steps; i += 1) {
      later(() => {
        if (!media) return;
        media.volume = Math.max(0, Math.min(1, start + (target - start) * (i / steps)));
      }, duration * 1000 * i / steps);
    }
  }

  function chrome() {
    const pct = Math.max(0, Math.min(100, state.step / TOTAL * 100));
    return `
      <div class="v3-grain"></div>
      <header class="v3-hud">
        <span>${state.step < 3 ? "BEFORE / AFTER" : state.step < 6 ? "FIELD RECORDER" : "ONE SMALL PEACE"}</span>
        <b>${storyLabels[state.step] || "ONE SMALL PEACE"}</b>
        <button class="v3-sound" id="v3Sound">${state.sound ? "SOUND ON" : "SILENT"}</button>
        <i class="v3-progress" style="--p:${pct}%"></i>
      </header>`;
  }

  function bindChrome() {
    const btn = document.getElementById("v3Sound");
    if (!btn) return;
    btn.onclick = () => {
      state.sound = !state.sound;
      if (state.sound) {
        ensureAudio();
        activeMedia.forEach(media => { media.muted = false; });
        if (state.step === 0 && state.beforePhase > 0) startSadScore("opening");
        if (document.querySelector(".v3-letter-book")) startSadScore("letter");
        tone(440, .16, .025);
      } else {
        activeMedia.forEach(media => { media.muted = true; });
        stopSadScore(.35);
      }
      btn.textContent = state.sound ? "SOUND ON" : "SILENT";
    };
  }

  function mount(html, withChrome = true) {
    clearScene();
    document.body.classList.toggle("v3-lock", !withChrome);
    root.innerHTML = `<div class="v3-shell">${withChrome ? chrome() : ""}${html}</div>`;
    bindChrome();
  }

  function transition(next, delay = 260) {
    clearScene();
    oldFade?.classList.add("on");
    later(() => {
      state.step = next;
      render();
      window.scrollTo(0, 0);
      oldFade?.classList.remove("on");
    }, delay);
  }

  function render() {
    const scenes = [
      renderBeforeWar,
      renderAlert,
      renderBrief,
      () => renderCamera(0),
      () => renderCamera(1),
      renderThird,
      renderShelterIntro,
      renderObjects,
      renderWind,
      renderMother,
      renderScratch,
      renderQuestions,
      renderWrite,
      renderSend,
      renderJourney,
      renderReframe,
      renderFinal
    ];
    (scenes[state.step] || scenes[0])();
  }

  function renderBeforeWar() {
    mount(`
      <section class="v3-scene v3-full v3-before">
        <img class="v3-bg" src="media/story/samir-before-war.png" alt="萨米尔和妹妹在桌边画海">
        <div class="v3-scrim"></div>
        <div class="v3-before-copy">
          <div class="v3-kicker">BEFORE THE CAMERA · BEFORE THE WAR</div>
          <h1 class="v3-title">先别认识战争。<br>先认识<em>萨米尔</em>。</h1>
          <p class="v3-lead">11 岁。他不喜欢别人替他选蓝色，因为他相信真正的海，比任何一支笔都更远一点。</p>
          <div id="v3BeforeAction"></div>
          <p style="margin-top:16px;color:#918b82;font-size:10px;line-height:1.6;max-width:560px">叙事说明：萨米尔及家庭影像是为本互动体验创作的合成叙事素材；第三段使用真实冲突新闻影像。我们不把任何真实儿童的身份或创伤当作游戏素材。</p>
        </div>
      </section>`);

    const action = document.getElementById("v3BeforeAction");
    const start = (sound) => {
      state.sound = sound;
      ensureAudio();
      if (sound) startSadScore("opening");
      state.beforePhase = 1;
      showPens();
    };

    const showStart = () => {
      action.innerHTML = `
        <div class="v3-actions">
          <button class="v3-btn main" id="v3Sit">坐到桌边</button>
          <button class="v3-quiet" id="v3Silent">静音进入</button>
        </div>`;
      document.getElementById("v3Sit").onclick = () => start(true);
      document.getElementById("v3Silent").onclick = () => start(false);
    };

    const showPens = () => {
      action.innerHTML = `
        <div class="v3-pen-panel">
          <p>萨米尔把三支笔推到你面前：<br><strong>“你觉得，海应该是哪一种蓝？”</strong></p>
          <div class="v3-pens">
            <button class="v3-pen" data-pen="浅蓝" style="--pen:#6fa4d8">晴天以后</button>
            <button class="v3-pen" data-pen="深蓝" style="--pen:#285ca9">很远的地方</button>
            <button class="v3-pen" data-pen="灰蓝" style="--pen:#60738e">快下雨时</button>
          </div>
        </div>`;
      document.querySelectorAll("[data-pen]").forEach(btn => {
        btn.onclick = () => {
          state.pen = btn.dataset.pen || "蓝色";
          pencilSound();
          state.dialogue = 0;
          showDialogue();
        };
      });
    };

    const dialogue = [
      ["萨米尔", "“不对。真正的海应该比这个更远一点。”"],
      ["莱拉 · 妹妹", "“你又没去过海的另一边。你怎么知道？”"],
      ["萨米尔", "“所以才要画。画出来，就能先去一次。”"],
      ["莱拉", "“那你把我也画进去。不要画得比你矮。”"],
      ["母亲", "“你们两个，先把星期四的作业写完。”"],
      ["萨米尔", "“妈妈，如果海的另一边有人，他会不会也在画我们？”"],
      ["母亲", "“也许。先别碰那颗柠檬——它酸得会让你们安静五分钟。”"],
      ["莱拉", "“那哥哥应该吃两颗。”"]
    ];
    const showDialogue = () => {
      document.querySelector(".v3-before")?.classList.add("dialogue-mode");
      const [who, line] = dialogue[state.dialogue];
      action.innerHTML = `
        <div class="v3-dialogue">
          <b>${who}</b>
          <p>${line}</p>
          <div class="v3-actions">
            <button class="v3-btn" id="v3DialogueNext">${state.dialogue === dialogue.length - 1 ? "记住这一刻" : "继续"}</button>
          </div>
        </div>`;
      document.getElementById("v3DialogueNext").onclick = () => {
        paperSound();
        if (state.dialogue < dialogue.length - 1) {
          state.dialogue += 1;
          showDialogue();
        } else {
          playFamilyTape();
        }
      };
    };

    if (state.beforePhase === 0) showStart();
    else showPens();
  }

  function playFamilyTape() {
    mount(`
      <section class="v3-homevideo" id="v3HomeVideoScene">
        <video id="v3FamilyVideo" src="media/story/samir-family-before-war.mp4" playsinline></video>
        <div class="v3-homevideo-frame"></div>
        <div class="v3-homevideo-label">FAMILY VIDEO · BEFORE THE WAR</div>
        <div class="v3-homevideo-time" id="v3FamilyTime">00:00 / 00:10</div>
        <div class="v3-homevideo-caption">
          <b>父亲走在前面。萨米尔回头等妹妹。</b>
          <span>那天，他们只是一起回家。</span>
        </div>
        <button class="v3-skip v3-hidden" id="v3SkipFamily">跳过录像</button>
        <i class="v3-homevideo-progress" id="v3FamilyProgress"></i>
        <div class="v3-homevideo-after v3-hidden" id="v3FamilyAfter">
          <div>
            <p>后来，萨米尔总会想起这十秒。</p>
            <span>父亲的背影。妹妹的手。回家的路。</span>
            <div class="v3-actions" style="justify-content:center"><button class="v3-btn main" id="v3ToAlert">继续</button></div>
          </div>
        </div>
      </section>`, false);
    const video = document.getElementById("v3FamilyVideo");
    const progress = document.getElementById("v3FamilyProgress");
    const time = document.getElementById("v3FamilyTime");
    const skip = document.getElementById("v3SkipFamily");
    activeMedia.push(video);
    video.muted = !state.sound;
    video.volume = .38;
    const finish = () => {
      if (video.dataset.finished) return;
      video.dataset.finished = "1";
      video.pause();
      const after = document.getElementById("v3FamilyAfter");
      after.classList.remove("v3-hidden");
      document.getElementById("v3ToAlert").onclick = () => transition(1);
      later(() => {
        if (document.getElementById("v3FamilyAfter")) transition(1);
      }, 4500);
    };
    video.ontimeupdate = () => {
      const sec = Math.min(10, Math.floor(video.currentTime));
      time.textContent = `00:${String(sec).padStart(2, "0")} / 00:10`;
      progress.style.width = `${video.duration ? video.currentTime / video.duration * 100 : 0}%`;
    };
    video.onended = finish;
    video.onerror = finish;
    later(() => skip.classList.remove("v3-hidden"), 3000);
    skip.onclick = finish;
    video.play().catch(() => {
      skip.textContent = "点击播放家庭录像";
      skip.classList.remove("v3-hidden");
      skip.onclick = () => {
        video.play().catch(finish);
        skip.textContent = "跳过录像";
      };
    });
  }

  function renderAlert() {
    stopSadScore(1.1);
    mount(`
      <section class="v3-scene v3-alert">
        <div class="v3-alert-box">
          <div class="v3-alert-live">● EMERGENCY BROADCAST · SIGNAL INTERRUPTED</div>
          <h2>母亲拉上了窗帘。<br>蓝色的笔滚到桌下。</h2>
          <div class="v3-alert-lines" id="v3AlertLines"></div>
          <div class="v3-actions v3-hidden" id="v3AlertAction">
            <button class="v3-btn main" id="v3YearsLater">几年以后 →</button>
          </div>
        </div>
        <i class="v3-rolling-pen"></i>
      </section>`);
    alertSound();
    const lines = [
      "警报持续 · 建议居民远离窗户",
      "学校停课 · 通信中断 · 道路关闭",
      "临时住所接收更多转移家庭",
      "新闻机构请求现场影像"
    ];
    const box = document.getElementById("v3AlertLines");
    lines.forEach((line, index) => later(() => {
      box.insertAdjacentHTML("beforeend", `<div class="v3-alert-line">${line}</div>`);
      if (index === lines.length - 1) {
        later(() => {
          document.getElementById("v3AlertAction").classList.remove("v3-hidden");
          document.getElementById("v3YearsLater").onclick = () => transition(2);
        }, 650);
      }
    }, 500 + index * 620));
  }

  function renderBrief() {
    mount(`
      <section class="v3-scene v3-brief">
        <div class="v3-brief-photo"><img src="media/scenes/classroom.jpg" alt="破损的城市与教室"></div>
        <div class="v3-brief-copy">
          <div class="v3-kicker">FIELD ASSIGNMENT · 17:28</div>
          <h2 class="v3-title" style="font-size:clamp(38px,5vw,70px)">你现在是一名<br>战地记者。</h2>
          <div class="v3-assignment">
            <div><i>01</i><span>建筑损毁</span><small>REQUIRED</small></div>
            <div><i>02</i><span>撤离现场</span><small>REQUIRED</small></div>
            <div><i>03</i><span>爆炸与烟尘</span><small>REQUIRED</small></div>
          </div>
          <div class="v3-editor-msg">编辑：“今天需要三张。拍清楚一点，别拍得太私人。”</div>
          <div class="v3-actions">
            <button class="v3-btn main" id="v3PickCamera">拿起相机</button>
          </div>
        </div>
      </section>`);
    document.getElementById("v3PickCamera").onclick = () => {
      tone(92, .24, .035, "triangle");
      transition(3);
    };
  }

  function captureVideoFrame(video) {
    if (!video || !video.videoWidth) return "";
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    try {
      canvas.getContext("2d").drawImage(video, 0, 0);
      return canvas.toDataURL("image/jpeg", .82);
    } catch (_) {
      return "";
    }
  }

  function filmHTML() {
    return [0, 1, 2].map((_, i) => {
      const still = state.stills[i];
      return `<i>${still ? `<img src="${still}" alt="已拍下的第 ${i + 1} 张照片">` : String(i + 1).padStart(2, "0")}</i>`;
    }).join("");
  }

  function renderCamera(index) {
    const config = [
      {
        src: "media/camera/war-01.mp4",
        title: "一座建筑",
        note: "系统将它归类为：STRUCTURAL DAMAGE",
        after: "照片角落里，墙面还留着孩子一年一年的身高刻度。"
      },
      {
        src: "media/camera/war-02.mp4",
        title: "正在撤离的人",
        note: "系统将他们归类为：DISPLACED CIVILIANS",
        after: "镜头边缘，一个女孩握着一颗玻璃弹珠。"
      }
    ][index];
    mount(`
      <section class="v3-scene v3-cam-stage">
        <div class="v3-camera">
          <div class="v3-camera-top"><span>FIELD UNIT 07</span><span class="v3-rec">REC</span><span>GAZA · 17:${index ? "36" : "31"}</span></div>
          <div class="v3-viewfinder">
            <video id="v3CamVideo" src="${config.src}" autoplay muted loop playsinline></video>
            <div class="v3-vf-frame"></div><div class="v3-focus"></div>
            <div class="v3-caption"><b>${config.title}</b><span>${config.note}</span></div>
            <div class="v3-flash" id="v3Flash"></div>
          </div>
          <div class="v3-camera-bottom">
            <div class="v3-film" id="v3Film">${filmHTML()}</div>
            <button class="v3-shutter" id="v3Shutter" aria-label="按下快门"></button>
            <div class="v3-photo-caption" id="v3PhotoNote">对准 · 呼吸 · 按下快门</div>
          </div>
        </div>
      </section>`);
    const video = document.getElementById("v3CamVideo");
    activeMedia.push(video);
    if (state.sound) playAudio("media/camera/sfx-01.aac", .24, true);
    const shutter = document.getElementById("v3Shutter");
    let done = false;
    shutter.onclick = () => {
      if (done) return;
      done = true;
      shutter.disabled = true;
      const flash = document.getElementById("v3Flash");
      flash.classList.add("on");
      playAudio("media/camera/sfx-02.aac", .55, false);
      const still = captureVideoFrame(video);
      state.stills[index] = still || (index === 0 ? "media/scenes/classroom.jpg" : "media/scenes/temporary-shelter.jpg");
      document.getElementById("v3Film").innerHTML = filmHTML();
      document.getElementById("v3PhotoNote").innerHTML = `<em>${config.after}</em>`;
      later(() => transition(index === 0 ? 4 : 5), 2400);
    };
  }

  function renderThird() {
    mount(`
      <section class="v3-scene v3-third">
        <div class="v3-third-setup">
          <div class="v3-kicker">FRAME 03 · WAITING</div>
          <h2>还差第三张。</h2>
          <div class="v3-editor-msg">编辑：“给我一张能上头版的。越近越好。”</div>
          <p>这一次，快门不会听从你。</p>
          <div class="v3-actions" style="justify-content:center">
            <button class="v3-btn main" id="v3AimThird">举起相机</button>
          </div>
        </div>
      </section>`);
    document.getElementById("v3AimThird").onclick = startIMAX;
  }

  function startIMAX() {
    clearScene();
    document.body.classList.add("v3-lock");
    root.innerHTML = `
      <div class="v3-shell">
        <div class="v3-imax" id="v3Imax">
          <video id="v3ImaxVideo" src="media/story/third-frame-imax.mp4" playsinline></video>
          <div class="v3-imax-rec">● REC · SIGNAL UNSTABLE</div>
          <div class="v3-imax-time" id="v3ImaxTime">00:00:00</div>
          <div class="v3-content-warning">真实冲突新闻影像 · 含爆炸与建筑坍塌画面。你可以使用右侧按钮跳过强烈画面，故事仍会继续。</div>
          <button class="v3-skip v3-hidden" id="v3SkipImax">跳过强烈画面</button>
          <i class="v3-imax-progress" id="v3ImaxProgress"></i>
        </div>
        <div class="v3-grain"></div>
      </div>`;
    const video = document.getElementById("v3ImaxVideo");
    activeMedia.push(video);
    video.muted = !state.sound;
    video.volume = .82;
    const time = document.getElementById("v3ImaxTime");
    const bar = document.getElementById("v3ImaxProgress");
    const skip = document.getElementById("v3SkipImax");
    later(() => skip.classList.remove("v3-hidden"), 6000);
    skip.onclick = finishIMAX;
    video.ontimeupdate = () => {
      const sec = Math.floor(video.currentTime);
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = String(sec % 60).padStart(2, "0");
      time.textContent = `00:${mm}:${ss}`;
      bar.style.setProperty("--vp", `${video.duration ? video.currentTime / video.duration * 100 : 0}%`);
    };
    video.onended = finishIMAX;
    video.onerror = () => {
      skip.textContent = "视频无法载入 · 继续故事";
      skip.classList.remove("v3-hidden");
    };
    video.play().catch(() => {
      skip.textContent = "点击播放完整影像";
      skip.classList.remove("v3-hidden");
      skip.onclick = () => {
        video.play().catch(finishIMAX);
        skip.textContent = "跳过强烈画面";
      };
    });
  }

  function finishIMAX() {
    clearScene();
    tinnitus();
    const lines = [
      ["这不是第三张照片。", "因为这一次，你没有按下快门。"],
      ["新闻还在报道一座城市。", "但镜头之外，有纸张被风吹动。"],
      ["废墟里，有人在叫一个名字。", "萨米尔。"]
    ];
    let index = 0;
    const show = () => {
      const [main, sub] = lines[index];
      root.innerHTML = `
        <div class="v3-shell">
          <section class="v3-blackout">
            <div>
              <div class="v3-black-line">${main}</div>
              <div class="v3-black-sub">${sub}</div>
              ${index === lines.length - 1 ? `<div class="v3-actions" style="justify-content:center"><button class="v3-btn main" id="v3EnterShelter">跟着声音走 →</button></div>` : ""}
            </div>
          </section>
          <div class="v3-grain"></div>
        </div>`;
      if (index === lines.length - 1) {
        document.getElementById("v3EnterShelter").onclick = () => transition(6);
      } else {
        later(() => { index += 1; show(); }, 2700);
      }
    };
    show();
  }

  function renderShelterIntro() {
    mount(`
      <section class="v3-scene v3-full" style="background:#090909">
        <img class="v3-bg" src="media/scenes/classroom.jpg" alt="破损教室">
        <div class="v3-scrim"></div>
        <div style="position:relative;z-index:4;max-width:700px">
          <div class="v3-kicker">THE CAMERA IS STILL RECORDING</div>
          <h2 class="v3-title" style="font-size:clamp(42px,7vw,88px)">先把相机放下。</h2>
          <p class="v3-lead">窗户已经没有玻璃。黑板上还留着星期四的美术课，桌面上散着一个孩子来不及带走的生活。</p>
          <div class="v3-actions">
            <button class="v3-btn main" id="v3PutCamera">放下相机</button>
          </div>
          <div class="v3-dialogue v3-hidden" id="v3CameraDown">
            <b>FIELD NOTE</b>
            <p>你已经拍下战争。现在，试着认识战争里具体的一个人。</p>
            <div class="v3-actions"><button class="v3-btn" id="v3LookAround">环顾教室 →</button></div>
          </div>
        </div>
      </section>`);
    document.getElementById("v3PutCamera").onclick = () => {
      noise(.4, .04, 420);
      document.getElementById("v3PutCamera").closest(".v3-actions").classList.add("v3-hidden");
      document.getElementById("v3CameraDown").classList.remove("v3-hidden");
      document.getElementById("v3LookAround").onclick = () => transition(7);
    };
  }

  function renderObjects() {
    mount(`
      <section class="v3-scene v3-shelter">
        <div class="v3-section-head">
          <div><div class="v3-kicker">SAMIR · 11 YEARS OLD</div><h2>他离开时，只能带走三样东西。</h2></div>
          <p>不要先决定什么“最有意义”。点开每一件东西，听见它曾经属于怎样的日常。你的包只能装下三件。</p>
        </div>
        <div class="v3-classroom" id="v3Classroom">
          <div class="v3-board">星期四 · 美术课<br>画一个你没有去过的地方。<small>窗外没有玻璃，字还没有被擦掉。</small></div>
          ${objects.map(item => `
            <button class="v3-object ${state.bag.includes(item.id) ? "chosen" : ""} ${state.seen.has(item.id) ? "seen" : ""}"
              data-object="${item.id}" style="--x:${item.x}%;--y:${item.y}%;--r:${item.r}deg">
              <span>${item.icon}</span><b>${item.name}</b>
            </button>`).join("")}
          <div class="v3-inventory">
            ${[0,1,2].map(i => {
              const item = objects.find(x => x.id === state.bag[i]);
              return `<div class="v3-slot ${item ? "filled" : ""}">${item ? item.name : `${i + 1} · 空`}</div>`;
            }).join("")}
            <button class="v3-btn main" id="v3LeaveClass" ${state.bag.length === 3 ? "" : "disabled"}>离开教室 →</button>
          </div>
        </div>
        <div id="v3MemoryMount"></div>
      </section>`);
    document.querySelectorAll("[data-object]").forEach(btn => {
      btn.onclick = () => openObject(btn.dataset.object);
    });
    document.getElementById("v3LeaveClass").onclick = () => {
      if (state.bag.length !== 3) return;
      transition(state.bag.includes("cards") ? 9 : 8);
    };
  }

  function openObject(id) {
    const item = objects.find(x => x.id === id);
    if (!item) return;
    state.seen.add(id);
    paperSound();
    const chosen = state.bag.includes(id);
    const full = state.bag.length >= 3 && !chosen;
    document.getElementById("v3MemoryMount").innerHTML = `
      <div class="v3-memory" id="v3Memory">
        <article class="v3-memory-card">
          <img src="${item.image}" alt="${item.name}">
          <div class="v3-memory-copy">
            <div class="v3-kicker">OBJECT MEMORY</div>
            <h3>${item.name}</h3>
            <blockquote>${item.quote}</blockquote>
            <p>${item.detail}</p>
            <div class="v3-actions">
              <button class="v3-btn main" id="v3ToggleObject">${chosen ? "放回桌面" : full ? "背包已满" : "带走它"}</button>
              <button class="v3-btn" id="v3CloseMemory">继续查看</button>
            </div>
          </div>
        </article>
      </div>`;
    const toggle = document.getElementById("v3ToggleObject");
    toggle.disabled = full;
    toggle.onclick = () => {
      if (chosen) state.bag = state.bag.filter(x => x !== id);
      else if (state.bag.length < 3) state.bag.push(id);
      renderObjects();
    };
    document.getElementById("v3CloseMemory").onclick = () => renderObjects();
  }

  function renderWind() {
    mount(`
      <section class="v3-scene v3-wind">
        <div>
          <div class="v3-wind-card">
            <div class="v3-sea-drawing"><span class="v3-bird-mark">⌁</span><i class="v3-wave"></i><i class="v3-wave two"></i></div>
          </div>
          <div class="v3-wind-copy">
            <div class="v3-kicker">AT THE DOOR</div>
            <h2>风翻开了一张你没有带走的纸。</h2>
            <p>你已经选满三件。相机仍留在身后的桌上。蓝色的海从灰尘里露出来，收件人一栏写着：“给世界另一边的人。”</p>
            <div class="v3-actions" style="justify-content:center">
              <button class="v3-btn main" id="v3TurnBack">回头</button>
              <button class="v3-btn" id="v3KeepWalking">继续离开</button>
            </div>
            <div class="v3-dialogue v3-hidden" id="v3NoLetter" style="text-align:left">
              <b>THIS LETTER REMAINS HERE</b>
              <p>如果没有人带走它，这个故事就没有收件人。</p>
            </div>
          </div>
        </div>
      </section>`);
    const showReplace = () => {
      const copy = document.querySelector(".v3-wind-copy");
      copy.innerHTML = `
        <div class="v3-kicker">MAKE ROOM</div>
        <h2>要把哪一件东西放回去？</h2>
        <p>你没有重新拿起桌上的相机。现在，你还要让背包里的一件东西，为这封信让出位置。</p>
        <div class="v3-actions" style="justify-content:center">
          ${state.bag.map(id => {
            const item = objects.find(x => x.id === id);
            return `<button class="v3-btn" data-replace="${id}">放回 · ${item.name}</button>`;
          }).join("")}
        </div>`;
      document.querySelectorAll("[data-replace]").forEach(btn => {
        btn.onclick = () => {
          state.bag = state.bag.filter(x => x !== btn.dataset.replace);
          state.bag.push("cards");
          paperSound();
          transition(9);
        };
      });
    };
    document.getElementById("v3TurnBack").onclick = showReplace;
    document.getElementById("v3KeepWalking").onclick = () => {
      const noLetter = document.getElementById("v3NoLetter");
      noLetter.classList.remove("v3-hidden");
      document.getElementById("v3KeepWalking").disabled = true;
      document.getElementById("v3TurnBack").textContent = "回去成为收件人";
    };
  }

  function renderMother() {
    mount(`
      <section class="v3-scene v3-mother">
        <div class="v3-mother-visual">
          <div class="v3-bag-stage" id="v3BagStage" style="--open:0;--covered:100%">
            <div class="v3-bag-cards"></div>
            <div class="v3-plastic" id="v3Plastic"></div>
            <div class="v3-drag-line"><i id="v3BagMeter"></i></div>
          </div>
        </div>
        <div class="v3-mother-copy">
          <div class="v3-kicker">WHAT HIS MOTHER SAVED</div>
          <h2>她不能替他寄出。<br>但她没有让雨先带走它们。</h2>
          <div class="v3-mother-lines" id="v3MotherLines"></div>
          <div class="v3-drag-hint" id="v3DragHint">按住透明塑料袋，向右慢慢拉开</div>
          <div class="v3-actions v3-hidden" id="v3MotherNext"><button class="v3-btn main">拿起最上面的一张 →</button></div>
        </div>
      </section>`);
    const stage = document.getElementById("v3BagStage");
    const plastic = document.getElementById("v3Plastic");
    const meter = document.getElementById("v3BagMeter");
    const linesBox = document.getElementById("v3MotherLines");
    const motherLines = [
      "“我告诉他，邮局已经没有了。”",
      "“他说，也许有一天会重新有。”",
      "“所以每次下雨，我还是会把这些纸收起来。”",
      "“我不能替他寄出去。”",
      "“但我至少不能让雨先把它们带走。”"
    ];
    let dragging = false;
    let shown = 0;
    let lastRustle = 0;
    const update = (clientX) => {
      const rect = stage.getBoundingClientRect();
      state.motherProgress = Math.max(state.motherProgress, Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)));
      const pct = state.motherProgress * 100;
      plastic.style.clipPath = `inset(0 ${pct}% 0 0)`;
      meter.style.width = `${pct}%`;
      if (Date.now() - lastRustle > 140) {
        paperSound();
        lastRustle = Date.now();
      }
      const target = Math.min(motherLines.length, Math.floor(state.motherProgress * 5.7));
      while (shown < target) {
        linesBox.insertAdjacentHTML("beforeend", `<div class="v3-mother-line">${motherLines[shown]}</div>`);
        shown += 1;
      }
      if (state.motherProgress > .88) {
        document.getElementById("v3DragHint").textContent = "纸张被一张一张压平。";
        const next = document.getElementById("v3MotherNext");
        next.classList.remove("v3-hidden");
        next.querySelector("button").onclick = () => transition(10);
      }
    };
    stage.onpointerdown = e => { dragging = true; stage.setPointerCapture(e.pointerId); update(e.clientX); };
    stage.onpointermove = e => { if (dragging) update(e.clientX); };
    stage.onpointerup = () => { dragging = false; };
  }

  function drawDust(canvas) {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * ratio);
    canvas.height = Math.floor(rect.height * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    grad.addColorStop(0, "#71685d");
    grad.addColorStop(.5, "#4f4a43");
    grad.addColorStop(1, "#817565");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);
    for (let i = 0; i < 2400; i += 1) {
      ctx.fillStyle = `rgba(230,220,202,${Math.random() * .14})`;
      ctx.fillRect(Math.random() * rect.width, Math.random() * rect.height, Math.random() * 3 + .5, Math.random() * 2 + .5);
    }
    ctx.fillStyle = "rgba(236,230,219,.8)";
    ctx.font = `${Math.max(14, rect.width * .018)}px ui-monospace`;
    ctx.fillText("用手擦去灰尘", 28, 42);
    return { ctx, ratio, rect };
  }

  function renderScratch() {
    mount(`
      <section class="v3-scene v3-scratch-scene">
        <div class="v3-scratch-wrap">
          <div class="v3-scratch-copy">
            <div class="v3-kicker">AN UNDELIVERED POSTCARD</div>
            <h2>别急着读。先把灰擦掉。</h2>
            <p>按住鼠标或手指，在明信片上来回擦拭。每一句话都曾被母亲从雨里保存下来。</p>
          </div>
          <div class="v3-postcard-reveal">
            <div class="v3-postcard-letter" id="v3LetterLines">
              <p>你好，陌生人。</p>
              <p>今天这里的天空是灰色的。</p>
              <p>但我还是用了蓝色画海。</p>
              <p>因为我怕有一天，我会忘记蓝色是什么样子。</p>
              <p><strong>你那里的天空是什么颜色？</strong></p>
              <small>— 萨米尔</small>
            </div>
            <canvas id="v3Scratch" aria-label="擦去明信片上的灰尘"></canvas>
          </div>
          <div class="v3-scratch-meter"><i id="v3ScratchMeter"></i></div>
          <div id="v3Recipient"></div>
        </div>
      </section>`);
    const canvas = document.getElementById("v3Scratch");
    const data = drawDust(canvas);
    const ctx = data.ctx;
    const rect = data.rect;
    let down = false;
    let distance = 0;
    let prev = null;
    ctx.globalCompositeOperation = "destination-out";
    const erase = (x, y) => {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(34, rect.width * .045), 0, Math.PI * 2);
      ctx.fill();
    };
    const updateScratch = e => {
      const box = canvas.getBoundingClientRect();
      const x = e.clientX - box.left;
      const y = e.clientY - box.top;
      if (prev) distance += Math.hypot(x - prev.x, y - prev.y);
      prev = { x, y };
      erase(x, y);
      state.scratch = Math.min(1, distance / Math.max(3200, box.width * 5));
      document.getElementById("v3ScratchMeter").style.width = `${state.scratch * 100}%`;
      const lines = [...document.querySelectorAll("#v3LetterLines p")];
      const revealCount = Math.min(lines.length, Math.floor(state.scratch * 6));
      lines.forEach((line, i) => line.classList.toggle("on", i < revealCount));
      if (state.scratch >= .86 && !document.getElementById("v3Recipient").children.length) {
        lines.forEach(line => line.classList.add("on"));
        document.getElementById("v3Recipient").innerHTML = `
          <div class="v3-recipient">
            <h3>灰尘下面，还有五页。</h3>
            <p>刚才只是明信片的正面。萨米尔把真正不敢说的话，写在了后面。</p>
            <div class="v3-actions" style="justify-content:center"><button class="v3-btn main" id="v3BecomeRecipient">继续读完这封信 →</button></div>
          </div>`;
        document.getElementById("v3BecomeRecipient").onclick = renderLetterPages;
      }
    };
    canvas.onpointerdown = e => {
      down = true;
      prev = null;
      canvas.setPointerCapture(e.pointerId);
      paperSound();
      updateScratch(e);
    };
    canvas.onpointermove = e => { if (down) updateScratch(e); };
    canvas.onpointerup = () => { down = false; prev = null; };
  }

  function renderLetterPages() {
    startSadScore("letter");
    mount(`
      <section class="v3-letter-book">
        <div class="v3-letter-haze"></div>
        <article class="v3-letter-paper" id="v3LetterPage" aria-live="polite"></article>
      </section>`);
    let page = 0;

    const showPage = () => {
      timers.forEach(clearTimeout);
      timers = [];
      const content = letterPages[page];
      const paper = document.getElementById("v3LetterPage");
      paper.classList.remove("turning");
      paper.innerHTML = `
        <header class="v3-letter-page-head">
          <span>PAGE ${String(page + 1).padStart(2, "0")} / ${String(letterPages.length).padStart(2, "0")}</span>
          <b>${content.label}</b>
        </header>
        <div class="v3-letter-lines">
          ${content.lines.map(line => `<p>${line}</p>`).join("")}
        </div>
        <footer class="v3-letter-foot">
          <button class="v3-quiet" id="v3RevealPage">立即显示本页</button>
          <button class="v3-btn main v3-hidden" id="v3NextLetterPage">
            ${page === letterPages.length - 1 ? "成为这封信的收件人 →" : "翻到下一页 →"}
          </button>
        </footer>`;
      const lines = [...paper.querySelectorAll(".v3-letter-lines p")];
      const reveal = () => {
        lines.forEach(line => line.classList.add("on"));
        document.getElementById("v3NextLetterPage")?.classList.remove("v3-hidden");
        document.getElementById("v3RevealPage")?.classList.add("v3-hidden");
      };
      lines.forEach((line, index) => later(() => {
        line.classList.add("on");
        if (index === lines.length - 1) {
          later(() => document.getElementById("v3NextLetterPage")?.classList.remove("v3-hidden"), 850);
        }
      }, 650 + index * 1650));
      document.getElementById("v3RevealPage").onclick = reveal;
      document.getElementById("v3NextLetterPage").onclick = () => {
        paperSound();
        if (page < letterPages.length - 1) {
          paper.classList.add("turning");
          later(() => {
            page += 1;
            showPage();
          }, 420);
        } else {
          stopSadScore(1.5);
          transition(11, 520);
        }
      };
    };
    showPage();
  }

  function renderQuestions() {
    let question = 0;
    mount(`
      <section class="v3-scene v3-sky-scene">
        <div class="v3-question-wrap" id="v3Question"></div>
      </section>`);
    const box = document.getElementById("v3Question");
    const show = () => {
      if (question === 0) {
        box.innerHTML = `
          <div class="v3-question-num">01 / 03 · LOOK UP</div>
          <h2>你那里的天空，今天是什么颜色？</h2>
          <div class="v3-answer-grid">
            <button class="v3-answer" data-sky="清澈的蓝色">清澈的蓝色</button>
            <button class="v3-answer" data-sky="安静的灰色">安静的灰色</button>
            <button class="v3-answer" data-sky="接近傍晚的橙蓝色">接近傍晚</button>
            <button class="v3-answer" data-sky="暂时看不到天空">暂时看不到</button>
          </div>`;
        document.querySelectorAll("[data-sky]").forEach(btn => btn.onclick = () => {
          state.sky = btn.dataset.sky;
          tone(440, .14, .02);
          question = 1;
          show();
        });
      } else if (question === 1) {
        box.innerHTML = `
          <div class="v3-question-num">02 / 03 · LISTEN</div>
          <h2>你窗外最普通的声音是什么？</h2>
          <input class="v3-text-answer" id="v3OrdinarySound" maxlength="40" placeholder="例如：汽车、鸟、空调、有人在说话……">
          <div class="v3-actions"><button class="v3-btn main" id="v3QuestionNext" disabled>继续</button></div>`;
        const input = document.getElementById("v3OrdinarySound");
        const next = document.getElementById("v3QuestionNext");
        input.oninput = () => { next.disabled = input.value.trim().length < 2; };
        next.onclick = () => { state.ordinarySound = input.value.trim(); question = 2; show(); };
        input.focus();
      } else {
        box.innerHTML = `
          <div class="v3-question-num">03 / 03 · NOTICE</div>
          <h2>因为萨米尔的信，你今天第一次认真注意到了什么？</h2>
          <input class="v3-text-answer" id="v3Unnoticed" maxlength="70" placeholder="写下一件很小、但真实的事">
          <div class="v3-actions"><button class="v3-btn main" id="v3ToWrite" disabled>把这些写进回信 →</button></div>`;
        const input = document.getElementById("v3Unnoticed");
        const next = document.getElementById("v3ToWrite");
        input.oninput = () => { next.disabled = input.value.trim().length < 3; };
        next.onclick = () => {
          state.unnoticed = input.value.trim();
          state.reply = `萨米尔：\n\n我这里今天的天空是${state.sky}。\n窗外最普通的声音是${state.ordinarySound}。以前我很少注意它。\n\n因为你的明信片，今天我第一次认真注意到：${state.unnoticed}。\n\n你画的那只鸟，我看见了。`;
          transition(12);
        };
        input.focus();
      }
    };
    show();
  }

  function renderWrite() {
    mount(`
      <section class="v3-scene v3-write-scene">
        <div class="v3-write-grid">
          <aside class="v3-agent">
            <div class="v3-kicker">PEACE ACTION AGENT</div>
            <h2>像回复一个普通孩子一样，回复他。</h2>
            <p>不追问创伤，不做无法兑现的承诺，也不把萨米尔缩成一个受害者符号。</p>
            <div class="v3-agent-note">Agent 已把你刚才真正看见、听见的内容放进草稿。至少改动一句，让它成为你的信。</div>
          </aside>
          <div class="v3-editor">
            <div class="v3-editor-top"><span>PRIVATE LETTER · TO SAMIR</span><span id="v3Count"></span></div>
            <textarea id="v3Reply" aria-label="写给萨米尔的回信"></textarea>
            <div class="v3-editor-foot">
              <span style="color:#888;font-size:11px">这封信不会被公开展示</span>
              <button class="v3-btn main" id="v3Review">完成并检查 →</button>
            </div>
          </div>
        </div>
        <div id="v3EthicsMount"></div>
      </section>`);
    const area = document.getElementById("v3Reply");
    const count = document.getElementById("v3Count");
    const review = document.getElementById("v3Review");
    area.value = state.reply;
    const update = () => {
      state.reply = area.value;
      const length = state.reply.replace(/\s/g, "").length;
      count.textContent = `${length} 字`;
      review.disabled = length < 45;
    };
    area.oninput = update;
    update();
    review.onclick = openEthicsReview;
  }

  function openEthicsReview() {
    document.getElementById("v3EthicsMount").innerHTML = `
      <div class="v3-ethics">
        <article class="v3-ethics-card">
          <div class="v3-kicker">ONE HUMAN TO ANOTHER</div>
          <h3>Agent 没有替你增加感动。<br>它只检查你是否尊重了对方。</h3>
          <p>“希望你永远安全”听起来温柔，但它是你无法保证的承诺。可以换成一件此刻真实发生的事。</p>
          <div class="v3-review-line"><del>我保证世界不会忘记你。</del><br><ins>我读完了你的信，并且会把你的问题记住。</ins></div>
          <div class="v3-actions">
            <button class="v3-btn main" id="v3UseHonest">采用诚实表达</button>
            <button class="v3-btn" id="v3KeepMine">我的原文没有这样承诺</button>
          </div>
        </article>
      </div>`;
    const proceed = (append) => {
      if (append) state.reply += "\n\n我读完了你的信，并且会把你的问题记住。";
      transition(13);
    };
    document.getElementById("v3UseHonest").onclick = () => proceed(true);
    document.getElementById("v3KeepMine").onclick = () => proceed(false);
  }

  function renderSend() {
    const skyArabic = {
      "清澈的蓝色": "أزرق صافٍ",
      "安静的灰色": "رمادي هادئ",
      "接近傍晚的橙蓝色": "أزرق وبرتقالي عند الغروب",
      "暂时看不到天空": "لا أستطيع رؤية السماء الآن"
    }[state.sky] || "لون هادئ";
    mount(`
      <section class="v3-scene v3-write-scene">
        <div class="v3-route-wrap">
          <div class="v3-kicker">DELIVER PRIVATELY · NOT FOR DISPLAY</div>
          <h2 style="font:500 clamp(38px,6vw,76px)/1 Georgia,'Songti SC',serif">现在，让它成为一封能够抵达的信。</h2>
          <p style="color:#aaa39a;line-height:1.7;margin-top:14px">产品不公开孩子的姓名、照片或具体位置。它只准备一个可由合作学校或公益组织私下转交的双语版本。</p>
          <div class="v3-memory-card" style="margin-top:30px;min-height:420px;grid-template-columns:1fr 1fr">
            <div class="v3-memory-copy">
              <div class="v3-kicker">中文原信</div>
              <blockquote style="font-size:16px;white-space:pre-line">${escapeHTML(state.reply)}</blockquote>
            </div>
            <div class="v3-memory-copy" style="background:#111315">
              <div class="v3-kicker">العربية · ARABIC</div>
              <blockquote dir="rtl" style="font-size:18px">سمير، لون السماء عندي اليوم هو ${skyArabic}. قرأت رسالتك ورأيت الطائر الذي رسمته. بسبب بطاقتك توقفت اليوم ونظرت إلى السماء طويلاً.</blockquote>
              <p>✓ 不追问创伤　✓ 不公开身份<br>✓ 不做空头承诺　✓ 等待自愿回应</p>
              <div class="v3-actions"><button class="v3-btn main" id="v3PrepareRoute">生成私下转交版本 →</button></div>
            </div>
          </div>
        </div>
      </section>`);
    document.getElementById("v3PrepareRoute").onclick = () => transition(14);
  }

  function escapeHTML(text) {
    return text.replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[ch]));
  }

  function renderJourney() {
    mount(`
      <section class="v3-scene v3-route-scene">
        <div class="v3-route-wrap">
          <div class="v3-kicker">A LETTER PASSES THROUGH ORDINARY HANDS</div>
          <h2>“我收到了”之前，<br>还有二十一天。</h2>
          <p>和平行动不是按下“发送”。它要经过翻译、打印、道路中断、等待，以及许多没有留下名字的人。</p>
          <div class="v3-timeline">
            <div class="v3-day" data-day="0"><b>DAY 01</b><span>志愿者完成阿拉伯语校对。</span></div>
            <div class="v3-day" data-day="1"><b>DAY 04</b><span>学校打印双语版本，装入透明文件袋。</span></div>
            <div class="v3-day stalled" data-day="2"><b>DAY 12</b><span>道路中断。信件停在原地。</span></div>
            <div class="v3-day" data-day="3"><b>DAY 18</b><span>另一位老师把它放进新的转交袋。</span></div>
            <div class="v3-day" data-day="4"><b>DAY 21</b><span>一只手，把信放到萨米尔面前。</span></div>
          </div>
          <div class="v3-route-status" id="v3RouteStatus">ROUTE PREPARED · WAITING</div>
          <div class="v3-actions v3-hidden" id="v3RouteNext"><button class="v3-btn main">打开回信 →</button></div>
        </div>
      </section>`);
    const statuses = [
      "TRANSLATION CHECKED · PRIVATE COPY ONLY",
      "PRINTED · IDENTITY REDACTED",
      "ROUTE INTERRUPTED · NO ETA",
      "ROUTE RESUMED · DO NOT REQUEST A REPLY",
      "DELIVERED · RESPONSE IS VOLUNTARY"
    ];
    const days = [...document.querySelectorAll(".v3-day")];
    let i = 0;
    const advance = () => {
      days[i].classList.add("on");
      document.getElementById("v3RouteStatus").textContent = statuses[i];
      tone(i === 2 ? 170 : 420 + i * 35, .18, .018, "triangle");
      const wait = i === 2 ? 2600 : 1100;
      i += 1;
      if (i < days.length) {
        later(advance, wait);
      } else {
        state.routeComplete = true;
        later(() => {
          const next = document.getElementById("v3RouteNext");
          next.classList.remove("v3-hidden");
          next.querySelector("button").onclick = () => transition(15);
        }, 900);
      }
    };
    later(advance, 700);
  }

  function renderReframe() {
    const still = state.stills[0] || "media/scenes/classroom.jpg";
    mount(`
      <section class="v3-scene v3-full" style="background:#050606;align-items:center">
        <img class="v3-bg" src="${still}" alt="最初拍下的战争照片" style="filter:grayscale(.55) contrast(1.15) brightness(.48)">
        <div class="v3-scrim"></div>
        <div style="position:relative;z-index:4;max-width:860px">
          <div class="v3-kicker">THE FIRST FRAME · SEEN AGAIN</div>
          <h2 class="v3-title" style="font-size:clamp(40px,7vw,92px)">一开始，系统把这里叫作<br><span id="v3Labels">STRUCTURAL DAMAGE</span></h2>
          <p class="v3-lead" id="v3ReframeCopy">建筑。损毁。数字。三个词足够写完一条新闻。</p>
          <div class="v3-actions v3-hidden" id="v3ReframeNext"><button class="v3-btn main">看见名字 →</button></div>
        </div>
      </section>`);
    later(() => {
      const label = document.getElementById("v3Labels");
      label.style.color = "#d95143";
      label.style.textDecoration = "line-through";
      document.getElementById("v3ReframeCopy").textContent = "但现在，你知道这张照片附近曾有一棵柠檬树、一颗弹珠、一堂星期四的美术课。";
    }, 1500);
    later(() => {
      document.getElementById("v3Labels").innerHTML = "<em>SAMIR</em>";
      document.getElementById("v3Labels").style.textDecoration = "none";
      const next = document.getElementById("v3ReframeNext");
      next.classList.remove("v3-hidden");
      next.querySelector("button").onclick = () => transition(16);
    }, 3600);
  }

  function renderFinal() {
    mount(`
      <section class="v3-scene v3-final">
        <div class="v3-final-photo"><img src="media/story/samir-portrait.png" alt="萨米尔"></div>
        <div class="v3-final-card">
          <div class="v3-kicker">A SCANNED POSTCARD · VOLUNTARY RESPONSE</div>
          <article class="v3-return-card">
            <div class="v3-sea-drawing">
              <span class="v3-bird-mark" style="right:35%">⌁</span>
              <span class="v3-bird-mark" style="right:21%;top:15%;font-size:25px">⌁</span>
              <i class="v3-wave"></i><i class="v3-wave two"></i>
            </div>
            <div class="v3-return-note">
              <p>“我收到了。</p>
              <p>天空还是灰色的。</p>
              <p>但我已经想起来，<br><em>蓝色</em>是什么样子了。”</p>
              <p style="margin-top:10px">“我画了两只鸟。<br>第一只是我的问题。<br>第二只是你的回答。”</p>
            </div>
          </article>
          <h2>世界没有停止开火。<br>但有一个孩子，收到了回答。</h2>
          <p>你没有替他讲述痛苦，也没有把自己想象成英雄。你只是让一封没有收件人的信，抵达了世界另一端。</p>
          <div class="v3-actions"><button class="v3-btn main" id="v3Meaning">继续 →</button></div>
        </div>
        <div id="v3ManifestoMount"></div>
      </section>`);
    document.getElementById("v3Meaning").onclick = showManifesto;
  }

  function showManifesto() {
    const beats = [
      ["A CAMERA CAN RECORD A WAR.", "相机可以记录一场战争。"],
      ["BUT ONLY A PERSON CAN ANSWER ANOTHER PERSON.", "但只有一个人，能真正回答另一个人。"],
      ["YOU DID NOT STOP A WAR.", "你没有停止一场战争。"],
      ["YOU STOPPED ONE CHILD FROM BELIEVING<br>THE WORLD HAD FORGOTTEN HIM.", "但你阻止了一个孩子相信：世界已经忘记了他。"],
      ["TO BE SEEN<br>IS THE SMALLEST UNIT OF <em>PEACE.</em>", "一个人被看见，是和平开始的最小单位。"],
      ["WE ARE THE WORLD.", "同一片天空下，我们从来都不是陌生人。"]
    ];
    let beat = 0;
    const mount = document.getElementById("v3ManifestoMount");
    const finalSong = new Audio("media/story/heal-the-world-from-2m09s.mp3");
    finalSong.preload = "auto";
    finalSong.volume = 0;
    finalSong.muted = !state.sound;
    activeMedia.push(finalSong);
    finalSong.play().then(() => fadeMedia(finalSong, .48, 3.5)).catch(() => {});

    const draw = () => {
      mount.innerHTML = `
        <div class="v3-manifesto" id="v3Manifesto">
          <div>
            <h2>${beats[beat][0]}</h2>
            <p>${beats[beat][1]}</p>
            ${beat === beats.length - 1 ? `
              <div class="v3-end-mark v3-end-wait">THE STORY CONTINUES IN A REAL CHILD'S VOICE</div>` :
              `<div class="v3-end-mark">点击继续</div>`}
          </div>
        </div>`;
      if (beat === beats.length - 1) {
        later(() => playFinalVideo(finalSong), 4200);
      } else {
        document.getElementById("v3Manifesto").onclick = () => {
          beat += 1;
          draw();
        };
      }
    };
    draw();
  }

  function playFinalVideo(finalSong) {
    const mount = document.getElementById("v3ManifestoMount");
    if (!mount) return;
    mount.innerHTML = `
      <section class="v3-outro-film">
        <video id="v3FinalVideo" src="media/story/final-children-message.mp4" playsinline preload="auto"></video>
        <div class="v3-outro-shade"></div>
        <div class="v3-outro-label">A CHILD'S VOICE · GAZA</div>
        <button class="v3-btn main v3-hidden" id="v3FinalVideoPlay">播放最后一段</button>
        <i class="v3-outro-progress" id="v3OutroProgress"></i>
      </section>`;
    const video = document.getElementById("v3FinalVideo");
    const playButton = document.getElementById("v3FinalVideoPlay");
    const progress = document.getElementById("v3OutroProgress");
    activeMedia.push(video);
    video.volume = .88;
    video.muted = !state.sound;
    fadeMedia(finalSong, .14, 2.2);
    video.ontimeupdate = () => {
      progress.style.width = `${video.duration ? video.currentTime / video.duration * 100 : 0}%`;
    };
    video.onended = () => showFinalBlack(finalSong);
    video.onerror = () => showFinalBlack(finalSong);
    const start = () => {
      playButton.classList.add("v3-hidden");
      video.play().catch(() => playButton.classList.remove("v3-hidden"));
    };
    playButton.onclick = start;
    start();
  }

  function showFinalBlack(finalSong) {
    fadeMedia(finalSong, 0, 4.5);
    const mount = document.getElementById("v3ManifestoMount");
    if (!mount) return;
    mount.innerHTML = `
      <section class="v3-final-black">
        <div>
          <h2>MAKE A BETTER PLACE<br>FOR YOU AND FOR ME.</h2>
          <p>ONE SMALL PEACE</p>
          <button class="v3-quiet v3-hidden" id="v3Restart">再次开始</button>
        </div>
      </section>`;
    later(() => {
      const restart = document.getElementById("v3Restart");
      restart?.classList.remove("v3-hidden");
      if (!restart) return;
      restart.onclick = () => {
        stopSadScore(.2);
        Object.assign(state, {
          step: 0, beforePhase: 0, dialogue: 0, pen: "", stills: [], bag: [],
          motherProgress: 0, scratch: 0, sky: "", ordinarySound: "", unnoticed: "",
          reply: "", routeComplete: false
        });
        state.seen = new Set();
        render();
      };
    }, 6500);
  }

  window.addEventListener("beforeunload", clearScene);
  render();
})();
