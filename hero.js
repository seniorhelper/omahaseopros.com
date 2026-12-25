/* Home hero: two matched pre-rendered stills of one corn field (closed, and with a path cut to the red barn).
   A small WebGL pass parts the corn between them in the field's own perspective, so the rows move aside
   like a zipper. The people are drawn at real positions in the same field and hidden by the corn. */
(function () {
  "use strict";
  var hero = document.querySelector(".hero.maze"), stage = hero && hero.querySelector(".maze-stage"); if (!stage) { return; }
  var still = stage.querySelector("img"), cv = stage.querySelector("canvas"), pull = hero.querySelector(".maze-pull");
  var tagT = hero.querySelector(".maze-tag.them"), tagY = hero.querySelector(".maze-tag.you");
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 1800, H = 1200, F = 950, CAM = 18, HC = 1.95, VX = 0.65, VY = 0.38;   /* the render's camera */
  var Z0 = 27, Z1 = 68, REST = 0.2;                                             /* zip front, metres from the camera */
  var BOX = [0.44, 0.24667, 0.89, 1];                                             /* part of the scene the open still covers */
  var gl, prog, spr, tex = {}, U = {}, V = {}, buf, cw = 0, ch = 0, floor = 0, acts = hero.querySelector(".hero-actions"), iw, ih, ox, oy, dpr = 1, small = false;
  var p = 0, goal = REST, hand = false, touched = false, seen = true, raf = 0, last = 0, clock = 0, done = false, drag = null;

  function proj(x, y, z) { return [VX * W + x / y * F, VY * H + (CAM - z) / y * F]; }
  function scr(q) { return [ox + q[0] / W * iw, oy + q[1] / H * ih]; }
  function size() {
    var cs = getComputedStyle(stage), fx = parseFloat(cs.getPropertyValue("--px")) / 100, fy = parseFloat(cs.getPropertyValue("--py")) / 100, s;
    cw = stage.clientWidth; ch = stage.clientHeight; s = Math.max(cw / W, ch / H); iw = W * s; ih = H * s; ox = small ? (cw - iw * 0.64) * 0.44 - 0.36 * iw : (cw - iw) * fx; oy = (ch - ih) * fy;
    dpr = Math.min(1.75, window.devicePixelRatio || 1); cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    floor = cw <= 900 ? acts.offsetTop - 76 : ch - 90; put();
  }
  function at(el, q, dy) { el.style.transform = "translate(" + q[0].toFixed(1) + "px," + (q[1] + dy).toFixed(1) + "px) translate(-50%,-100%)"; }
  function front() { return Z0 - 3 + p * (Z1 - Z0 + 3); }
  function pullAt(v) {   /* the handle rides the opening, but always starts clear of the buttons */
    var a = scr(proj(0, 32, 1)), b = scr(proj(0, 43, 1)), y; v = Math.max(0, Math.min(1, v)); if (floor) { a[1] = Math.min(a[1], floor); b[1] = Math.min(b[1], a[1] - 34); }
    y = b[1] + (a[1] - b[1]) * Math.pow(1 - v, 1.35); return [a[0], y];
  }
  function put() {
    at(tagT, scr(proj(15.2, 63, 6.2)), -9); at(tagY, scr(proj(0, 62, 9.8)), -9);
    var q = pullAt(p); pull.style.transform = "translate(" + q[0].toFixed(1) + "px," + q[1].toFixed(1) + "px)";
  }

  var VS = "attribute vec2 a;varying vec2 v;uniform vec4 r;void main(){v=a*.5+.5;v.y=1.-v.y;vec2 q=r.xy+v*r.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}";
  var FS = [
    "precision highp float;varying vec2 v;uniform sampler2D shut,open;uniform vec4 box,crop;uniform float z,p,t;uniform vec4 lamp[4];",
    "const float W=1800.,H=1200.,F=950.,C=18.,K=1.95;",
    "float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}",
    "float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
    "vec3 A(vec2 q){return texture2D(shut,(clamp(q,crop.xy+.001,crop.zw-.001)-crop.xy)/(crop.zw-crop.xy)).rgb;}",
    "vec3 B(vec2 q){return texture2D(open,(q-box.xy)/(box.zw-box.xy)).rgb;}",
    "void main(){vec2 q=v;float dy=(v.y-.38)*H;vec3 c;",
    "if(dy<2.){c=A(q);if(q.y>box.y&&q.x>box.x&&q.x<box.z)c=mix(c,B(q),smoothstep(.86,1.,p));gl_FragColor=vec4(c,1.);return;}",
    "float Y=F*(C-K)/dy,X=(v.x-.65)*W/dy*(C-K),far=1.-smoothstep(54.2,55.1,Y);",
    /* wind: slow gust fronts crossing the field, bending tops and turning leaves to the light */
    "float g1=n(vec2(X*.10-t*.55,Y*.13+t*.12)),g2=n(vec2(X*.9-t*2.1,Y*.9));float gust=smoothstep(.38,.85,g1);",
    "vec2 w=vec2((g2-.5)*(1.2+4.2*gust)+gust*1.6,(g2-.5)*1.1)*far*min(1.6,dy/330.);w/=vec2(W,H);",
    "float s=clamp((z-Y)/9.,0.,1.);s=s*s*(3.-2.*s);float ax=abs(X),G=2.35*s,R=6.5,jag=(n(vec2(Y*3.1,X>0.?3.:9.))-.5)*.55*s*(1.-s)*4.;G=max(0.,G+jag*.5*step(.01,s));",
    "float a2=ax<R?(ax-G)*R/(R-G):ax;float sg=X<0.?-1.:1.;vec2 qa=q;qa.x=.65+sg*max(a2,0.)*dy/(C-K)/W;",
    "float nf=exp(-pow((z-Y-2.)/3.2,2.))*step(.02,p)*(1.-smoothstep(.93,1.,p));",
    "w.x+=sg*sin(t*13.+Y*4.+X*3.)*nf*exp(-ax*.55)*2.2/W;",
    "c=A(qa+w);float inb=step(box.x,q.x)*step(q.x,box.z)*step(box.y,q.y);",
    "if(inb>.5){vec3 o=B(q+w*step(2.2,ax));float m=G>0.02?1.-smoothstep(G-.22,G+.06,ax):0.;float lip=smoothstep(0.,1.1,G-ax);o*=mix(1.,mix(.42+.58*lip,1.,smoothstep(.72,1.,s)),far);",
    "float all=smoothstep(.8,1.,s)*(1.-smoothstep(5.,6.4,ax));m=max(m,all);m=mix(m,smoothstep(.86,1.,p),1.-far);c=mix(c,o,m);",
    "c*=1.-.34*exp(-pow((ax-G)/.5,2.))*s*far*(1.-smoothstep(.72,1.,s));}",
    "float L=dot(c,vec3(.3,.6,.1));c+=c*vec3(.34,.29,.08)*(gust-.32)*far*smoothstep(.06,.3,L)*(1.-smoothstep(.55,.9,L));",
    /* dust lifted where the rows let go, drifting downwind in the low sun */
    "float d=n(vec2(X*.55-t*.5,Y*.4-t*.3))*n(vec2(X*1.3-t*.9,Y*1.1+t*.2));c+=vec3(1.,.78,.45)*nf*exp(-ax*.33)*d*.62;",
    "c+=vec3(1.,.8,.5)*.05*n(vec2(X*.06-t*.16,Y*.05));",
    "for(int i=0;i<4;i++){vec2 e=vec2(X-lamp[i].x,(Y-lamp[i].y)*.9);c+=c*vec3(.95,.55,.16)*lamp[i].z*exp(-dot(e,e)/3.2);}",
    "gl_FragColor=vec4(c,1.);}"].join("\n");
  var FP = "precision highp float;varying vec2 v;uniform sampler2D s,dep;uniform vec4 cell,view,crop;uniform float y,free,al,glow;uniform vec2 res;void main(){vec2 q=(gl_FragCoord.xy/res);q.y=1.-q.y;q=view.xy+q*view.zw;float d=texture2D(dep,q).r*90.;float k=max(free,smoothstep(y-1.1,y-.3,d));if(glow>1.5){vec2 e=(v-.5)*2.;float a=exp(-dot(e,e)*3.5)*al*mix(.25,1.,k);gl_FragColor=vec4(vec3(1.,.72,.28)*a*.42,0.);return;}if(glow>.5){vec2 e=(v-.5)*2.;gl_FragColor=vec4(0.,0.,0.,max(0.,1.-dot(e,e))*.5*al*k);return;}vec4 c=texture2D(s,cell.xy+v*cell.zw);gl_FragColor=c*al*k;}";

  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { throw new Error(gl.getShaderInfoLog(o)); } return o; }
  function pr(f, names, box) { var o = gl.createProgram(); gl.attachShader(o, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(o, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(o, 0, "a"); gl.linkProgram(o); names.forEach(function (n) { box[n] = gl.getUniformLocation(o, n); }); return o; }
  function up(name, im, unit) {
    var o = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, o);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, name === "men"); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); tex[name] = o;
  }

  /* ---- people: one is lost in the maze, two take the easy lane next door ---- */
  var LOST = [[-6.5, 25], [-6.5, 31], [5.5, 31], [5.5, 27.5], [5.5, 31], [-6.5, 31], [-10.5, 32], [-10.5, 37], [-2.6, 37], [-2.6, 43], [6.6, 43], [6.6, 38], [6.6, 43], [-2.6, 43], [-2.6, 37], [-10.5, 37], [-10.5, 32], [-6.5, 31]];
  var LANE = [[6.6, 20], [8.4, 28], [12.6, 43], [15, 58], [15.1, 62]], PATH = [[0, 22], [0, 62]];
  function man(route, speed, d, loop) { var m = { r: route, v: speed, i: 0, x: route[0][0], y: route[0][1], a: 0, view: 0, flip: 1, step: d * 3, loop: loop, on: "", rest: 0, sc: 1.28 }; walk(m, d); return m; }
  function walk(m, dist) {
    while (dist > 0) {
      var b = m.r[m.i + 1]; if (!b) { m.end = true; return; }
      var dx = b[0] - m.x, dy = b[1] - m.y, l = Math.hypot(dx, dy); if (l > 0.01) { m.view = Math.abs(dx) > Math.abs(dy) * 1.2 ? 1 : (dy > 0 ? 0 : 2); m.flip = dx < 0 ? -1 : 1; }
      if (l <= dist) { m.x = b[0]; m.y = b[1]; m.i++; dist -= l; m.step += l; } else { m.x += dx / l * dist; m.y += dy / l * dist; m.step += dist; return; }
    }
  }
  var men = [man(LOST, 2.5, 7, true), man(LANE, 2.3, 14), man(LANE, 2.3, 33), null];
  function crowd(dt) {
    var op = p > 0.93, i, m, b;
    for (i = 0; i < 4; i++) {
      m = men[i];
      if (!m) { if (op) { men[i] = man(PATH, 3, 4); men[i].on = "path"; } continue; }
      if (op && !m.on && i === 0) {                 /* the lost one is standing beside the new path: walk out of the maze and up it */
        b = Math.abs(m.y - 31) < 0.3 || m.y < 31 ? 31 : m.y > 40 || m.x > -3 ? 43 : 0;
        if (b && Math.abs(m.y - b) < 0.35) { m.r = [[m.x, m.y], [0, b], [0, 62]]; m.i = 0; m.v = 3; m.on = "path"; }
      }
      if (m.on === "path" && p < 0.9) { m.a -= dt * 3; if (m.a <= 0) { men[i] = i === 3 ? null : i ? man(LANE, 2.3, 4) : man(LOST, 2.5, 7, true); } continue; }
      walk(m, m.v * dt);
      if (m.end) { m.a -= dt * 2.2; if (m.a <= 0) { if (m.loop && m.on !== "path") { m.end = false; m.i = 0; m.a = 1; m.r = LOST; } else { men[i] = op ? man(PATH, 3, i * 1.4) : i === 0 ? man(LOST, 2.5, 7, true) : i === 3 ? null : man(LANE, 2.3, 0); if (op && men[i]) { men[i].on = "path"; } } } }
      else { m.a = Math.min(1, m.a + dt * 2); }
    }
  }
  function rect(prog, u, x0, y0, w, h) { gl.uniform4f(u, x0 / cw, y0 / ch, w / cw, h / ch); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function draw() {
    var i, m, vw = [-ox / iw, -oy / ih, cw / iw, ch / ih];
    gl.disable(gl.BLEND); gl.useProgram(prog); gl.uniform1f(U.z, front()); gl.uniform1f(U.p, p); gl.uniform1f(U.t, clock);
    var l = []; for (i = 0; i < 4; i++) { m = men[i]; l.push(m ? m.x : 0, m ? m.y : 0, m ? m.a * (0.8 + 0.1 * Math.sin(clock * 9 + i)) : 0, 0); }
    gl.uniform4fv(U.lamp, l);
    rect(prog, U.r, ox, oy, iw, ih);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(spr); gl.uniform4fv(V.view, vw); gl.uniform2f(V.res, cv.width, cv.height);
    men.filter(Boolean).sort(function (a, b) { return b.y - a.y; }).forEach(function (m) {
      var foot = scr(proj(m.x, m.y, 0)), s = F / m.y * iw / W * m.sc, h = 2.3 * s, w = h * 0.75, k = Math.floor(m.step * 2.6) % 6, al = Math.max(0, Math.min(1, m.a));
      gl.uniform1f(V.y, m.y); gl.uniform1f(V.free, m.on === "path" && Math.abs(m.x) < 2 && p > 0.9 ? 1 : 0); gl.uniform1f(V.al, al);
      gl.uniform1f(V.glow, 1); rect(spr, V.r, foot[0] - 0.35 * s, foot[1] - 0.24 * s, 2.5 * s, 0.5 * s);
      gl.uniform1f(V.glow, 0); gl.uniform4f(V.cell, (k + (m.flip < 0 && m.view === 1 ? 1 : 0)) / 6, m.view / 3, (m.flip < 0 && m.view === 1 ? -1 : 1) / 6, 1 / 3);
      rect(spr, V.r, foot[0] - w / 2, foot[1] - h * 0.93, w, h);
      gl.uniform1f(V.glow, 2); rect(spr, V.r, foot[0] + 0.36 * s * m.flip - 1.1 * s, foot[1] - 1.9 * s, 2.2 * s, 2.2 * s);
    });
  }
  function frame(t) {
    raf = 0; if (!seen || document.hidden) { return; }
    var dt = Math.max(0.001, Math.min(0.05, (t - last) / 1000)); last = t; clock += dt;
    if (!touched && !drag) { goal = clock < 0.35 ? 0 : clock < 3.6 ? REST + 0.05 * Math.sin((clock - 0.35) * 2.4) : 1; }
    var sp = drag ? 16 : touched ? 5 : goal > 0.9 ? 1.15 : 3.2, d = (goal - p) * (1 - Math.exp(-dt * sp)); if (!drag) { d = Math.max(-0.75 * dt, Math.min(0.55 * dt, d)); }
    p += d; if (goal === 1 && p > 0.997) { p = 1; }
    var o = p > 0.93; if (o !== done) { done = o; tagY.textContent = o ? "Your business, easy to find" : "Your business"; pull.classList.toggle("used", o || touched); pull.setAttribute("aria-valuetext", o ? "Path open to your business" : "Corn closed"); hero.classList.toggle("open", o); }
    pull.setAttribute("aria-valuenow", String(Math.round(p * 100)));
    crowd(dt); put(); draw(); raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && tex.shut) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  function down(e, own) { if (e.button) { return; } drag = { x: e.clientX, y: e.clientY, p: p, own: own, moved: 0 }; if (own) { e.preventDefault(); } try { e.currentTarget.setPointerCapture(e.pointerId); } catch (z) { /* fine */ } stage.classList.add("held"); }
  function move(e) {
    if (!drag) { return; } var dx = e.clientX - drag.x, dy = drag.y - e.clientY, a = pullAt(0)[1] - pullAt(1)[1];
    drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy)); if (drag.moved < 5) { return; }
    touched = true; pull.classList.add("used"); goal = Math.max(0.03, Math.min(1, drag.p + (drag.own && Math.abs(dy) > Math.abs(dx) ? dy / a : Math.abs(dx) / Math.min(320, cw * 0.55) * (drag.p > 0.9 ? -1 : 1))));
  }
  function end() { if (!drag) { return; } var m = drag.moved; if (m < 5) { touched = true; goal = p > 0.6 ? REST : 1; } else { goal = goal > 0.45 ? 1 : REST; } drag = null; stage.classList.remove("held"); }
  stage.addEventListener("pointerdown", function (e) { down(e, false); }); pull.addEventListener("pointerdown", function (e) { down(e, true); });
  [stage, pull].forEach(function (el) { el.addEventListener("pointermove", move); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", function () { drag = null; if (touched) { goal = goal > 0.45 ? 1 : REST; } stage.classList.remove("held"); }); });
  pull.addEventListener("keydown", function (e) {
    var k = { ArrowUp: 0.12, ArrowRight: 0.12, ArrowDown: -0.12, ArrowLeft: -0.12, Home: -1, End: 1, Enter: 9, " ": 9 }[e.key]; if (!k) { return; }
    e.preventDefault(); touched = true; goal = k === 9 ? (goal > 0.6 ? REST : 1) : Math.max(0, Math.min(1, goal + k));
  });
  if ("IntersectionObserver" in window) { new IntersectionObserver(function (en) { seen = en[0].isIntersecting; document.documentElement.classList.toggle("in-hero", seen && en[0].intersectionRatio > 0.25); if (seen) { go(); } }, { threshold: [0, 0.25, 0.5] }).observe(hero); }
  document.addEventListener("visibilitychange", go);

  function load(src, cb) { var im = new Image(); im.onload = function () { cb(im); }; im.src = src; }
  var begun = false;
  function init() {
    if (begun) { return; } begun = true;
    if (calm) { still.closest("picture").querySelectorAll("source").forEach(function (s) { s.remove(); }); still.src = stage.getAttribute("data-calm"); if (innerWidth <= 640) { still.style.objectPosition = "75% 100%"; } return; }
    gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }); if (!gl) { return; }
    var d = stage.dataset; small = matchMedia("(max-width:640px)").matches; var got = {}, need = { shut: small ? d.shutPhone : d.shut, open: d.open, dep: d.depth, men: d.men };
    Object.keys(need).forEach(function (k) { load(need[k], function (im) { got[k] = im; if (got.shut && got.open && got.dep && got.men) { start(got); } }); });
  }
  function start(got) {
    try {
      prog = pr(FS, ["r", "shut", "open", "box", "crop", "z", "p", "t", "lamp"], U); spr = pr(FP, ["r", "s", "dep", "cell", "view", "y", "free", "al", "glow", "res"], V);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ["shut", "open", "dep", "men"].forEach(function (k, i) { up(k, got[k], i); });
      gl.useProgram(prog); gl.uniform1i(U.shut, 0); gl.uniform1i(U.open, 1); gl.uniform4fv(U.box, BOX); gl.uniform4fv(U.crop, small ? [0.36, 0, 1, 1] : [0, 0, 1, 1]);
      gl.useProgram(spr); gl.uniform1i(V.dep, 2); gl.uniform1i(V.s, 3);
    } catch (er) { if (window.console) { console.warn("hero", er); } return; }
    cv.addEventListener("webglcontextlost", function () { stage.classList.remove("live"); seen = false; });
    size(); addEventListener("resize", size); if ("ResizeObserver" in window) { new ResizeObserver(size).observe(stage); } draw(); hero.classList.add("live"); stage.classList.add("live"); go();
  }
  if (document.readyState === "complete") { init(); } else { addEventListener("load", init); setTimeout(init, 1500); }
})();
