const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function animate(canvas, draw, active) {
  const ctx = canvas.getContext('2d');
  const start = performance.now();
  function frame(now) {
    if (!active()) return;
    const w = innerWidth, h = innerHeight;
    const scale = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
      canvas.width = Math.round(w*scale);
      canvas.height = Math.round(h*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
    }
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h, (now-start)/1000);
    if (!reduced.matches) requestAnimationFrame(frame);
  }
  frame(start);
}

const flakes = Array.from({length: 145}, () => [Math.random(), Math.random(), Math.random()]);
animate(document.querySelector('#snow'), (ctx,w,h,t) => {
  ctx.fillStyle = '#fff';
  for (const [x,y,z] of flakes) {
    ctx.globalAlpha = .34 + .36*Math.sin(t*1.4+x*85);
    ctx.beginPath();
    ctx.arc(x*w+16*Math.sin(t*.6+y*75), (y*h+t*(10+22*z))%(h+8)-4, .4+1.6*z*z,0,Math.PI*2);
    ctx.fill();
  }
}, () => true);

export function playShow(dialog) {
  const palette = ['#ffcf78','#ff96ab','#a6e6ff','#ffedbd','#c5afff'];
  const extras = [];
  dialog.onclick = e => {
    if (e.target.closest('button')) return;
    extras.push([e.clientX/innerWidth,e.clientY/innerHeight,performance.now()/1000]);
    if (extras.length > 6) extras.shift();
  };
  animate(dialog.querySelector('canvas'), (ctx,w,h,t) => {
    ctx.globalCompositeOperation = 'lighter';
    const r = Math.min(w*.27,h*.22);
    function burst(x,y,age,index) {
      if (age < -.7 || age > 2.2) return;
      ctx.strokeStyle = palette[index%5];
      ctx.lineCap = 'round';
      if (age < 0) {
        const height = y + (h*.77-y)*(age/.7)**2;
        ctx.globalAlpha = .9;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x,height);
        ctx.lineTo(x,height+22);
        ctx.stroke();
        return;
      }
      for (let i=0; i<135; i++) {
        const angle = i*2.4 + index + Math.sin(i*184)*.038;
        const radius = r*(.31+.68*Math.sqrt(i/135)+.09*Math.cos(i*89));
        const dx = Math.cos(angle)*radius, dy = Math.sin(angle)*radius;
        const point = a => [x+dx*(1-Math.exp(-2.6*a)), y+dy*(1-Math.exp(-2.6*a))+r*.15*a*a];
        ctx.globalAlpha = Math.max(0,1-age/2.2)*(.69+.31*Math.sin(i+age*20));
        const glow = ctx.globalAlpha;
        ctx.globalAlpha = glow*.34;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(...point(Math.max(0,age-.38)));
        ctx.lineTo(...point(age));
        ctx.stroke();
        ctx.globalAlpha = glow;
        ctx.lineWidth = 1+i%3*.45;
        ctx.beginPath();
        ctx.moveTo(...point(Math.max(0,age-.15)));
        ctx.lineTo(...point(age));
        ctx.stroke();
        ctx.fillStyle = '#fff7ce';
        const [px,py] = point(age);
        ctx.fillRect(px-1,py-1,2,2);
        ctx.globalAlpha *= .18;
        ctx.fillRect(px-2.5,py-2.5,5,5);
      }
    }
    const time = reduced.matches ? 1.3 : t+.55;
    for (let n=Math.max(0,Math.floor(time/.67)-4); n<=Math.floor(time/.67)+1; n++) {
      burst(w*[.31,.73,.47,.17,.82][n%5], h*[.24,.36,.2,.43,.21][n%5], time-n*.67,n);
    }
    extras.forEach(([x,y,at],i) => burst(x*w,y*h,performance.now()/1000-at,i));
  }, () => dialog.open);
}
