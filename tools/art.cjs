// Original game artwork. Each 256 x 192 atlas cell has a common pivot at its centre.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const root = path.resolve(__dirname, "..");
const out = name => path.join(root, "site/dist/client/assets", name);
const palette = [
  ["#ff377a","#ff7c9c","#ad075c","#460834","#ffe4e4"],
  ["#ae55ff","#d498ff","#701aca","#30115b","#f8ecff"],
  ["#11bfff","#68eaff","#1a52d9","#061b5e","#e2ffff"],
  ["#73f452","#c7ff81","#14a553","#004437","#f5ffe2"],
  ["#27dfff","#92efff","#125ae6","#07154c","#ffffff"],
  ["#ff9c2b","#ffda61","#d1400e","#65121a","#ffffb3"]
];
const p = (d,fill,stroke="none",w=1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const l = (d,c,w=1) => p(d,"none",c,w);
const circ = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const g = (s,t) => `<g transform="${t}">${s}</g>`;
const pair = s => s + g(s,"scale(-1 1)");
const gradient = (id,cols,radial=false) => {
  const name=radial?"radialGradient":"linearGradient";
  return `<${name} id="${id}" ${radial?'':'x1="0" y1="0" x2="0.15" y2="1"'}>${cols.map(([off,c,a=1])=>
    `<stop offset="${off}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</${name}>`;
};
const svg = (w,h,v,body,defs="") => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${v}"><defs>${defs}</defs>${body}</svg>`);
const metal="url(#shell)", plate="url(#plate)", glass="url(#glass)", light="url(#light)", halo="url(#halo)", black="#070921";
function sprite(row,frame){
  const [main,hi,mid,low,shine]=palette[row];
  const defs=gradient("shell",[[0,shine],[.09,hi],[.4,main],[.68,mid],[.93,low],[1,main]])+
    gradient("plate",[[0,hi],[.46,main],[.47,mid],[1,low]])+
    gradient("glass",[[0,low],[.55,"#080920"],[1,low]])+
    gradient("light",[[0,"#ffffff"],[.37,shine],[.64,main,.6],[1,main,0]],true)+
    gradient("halo",[[0,main,.53],[.51,main,.19],[.82,main,.05],[1,main,0]],true)+
    gradient("silver",[[0,"#e9ffff"],[.45,"#fafbff"],[.5,"#b9d8ff"],[.83,"#6778a9"],[1,"#252c52"]])+
    gradient("fire",[[0,"#ffffff"],[.3,"#64fbff"],[.68,"#0080ff"],[1,"#1d45ff",0]]);
  const a=[-1,0,1,0][frame], b=[0,1,0,-1][frame];
  const shell = d=>p(d,metal,hi,1.3);
  const edge = d=>p(d,plate,main,1.35);
  const eye = (x,y,r)=>circ(x,y,r*2,light)+circ(x,y,r,shine)+circ(x,y,r*.63,"white");
  let body=g(circ(0,0,48,halo),"scale(1.28 1)");
  switch(row){
    case 0: { // Thorn: crown, articulated hooked forearms and twin incandescent slits
      const claw=edge("M-22 0 -36 -3 -42 7 -39 19 -31 24 -34 13 -28 9 -30 17 -24 12Z")+
        p("M-36 -1 -41 7 -36 5 -29 5 -26 0Z",hi)+l("M-38 15 -33 22",hi,1.5)+circ(-34,6,2,shine);
      body+=pair(g(claw,`rotate(${a*11} -23 0)`)+
        g(edge("M-19 12 -8 14 -11 21 -19 27 -16 19Z"),`rotate(${-a*14} -13 14)`)+
        shell("M-11 -15 -23 -19 -31 -30 -30 -13 -23 -5 -14 -4Z")+
        p("M-31 -28 -29 -12 -24 -8Z",shine));
      body+=shell("M-30 3 -24 -12 -13 -17 -9 -14 0 -22 9 -14 13 -17 24 -12 30 3 20 14 0 19 -20 14Z")+
        p("M-24 -4 -9 -3 0 2 9 -3 24 -4 19 10 0 14 -19 10Z",glass,low,2)+
        pair(p("M-22 -2 -5 4 -8 9 -17 8Z",main)+p("M-20 0 -6 5 -9 8 -16 6Z","white")+
          p("M-25 -8 -14 -15 -7 -12 -18 -11Z",shine)+l("M-25 -5 -12 -4 -4 0",hi,2)+
          l("M-26 7 -20 13 -8 15",main,2))+
        p("M-8 -13 0 -20 8 -13 0 -4Z",plate,hi,1)+p("M-4 -14 0 -18 4 -14 0 -11Z",shine)+
        p("M-5 13 0 10 5 13 0 18Z",hi);
      break;
    }
    case 1: { // Vesper: two independently folding wing sections
      const fin=shell("M-13 -9 -27 -10 -43 -23 -39 -5 -31 4 -33 14 -22 9 -15 16 -10 5Z")+
        p("M-41 -19 -29 -7 -18 -6 -22 -3 -34 -5Z",shine)+
        p("M-36 -3 -24 -1 -23 5 -29 10 -28 3Z",mid)+l("M-34 -2 -26 1 -26 4",hi,1.8);
      body+=pair(g(fin,`rotate(${a*15} -14 1)`)+
        g(edge("M-15 7 -8 13 -9 22 -3 26 -14 24 -19 17Z"),`rotate(${b*15} -14 11)`)+
        edge("M-13 -8 -19 -23 -5 -14Z"));
      body+=shell("M-22 2 -17 -11 -7 -16 0 -20 7 -16 17 -11 22 2 14 15 0 21 -14 15Z")+
        pair(p("M-20 -1 -14 -10 -5 -12 -14 -4 -16 3Z",hi)+l("M-20 4 -13 12",main,2))+
        circ(0,1,15.8,low)+circ(0,1,14,main)+circ(0,1,12,black)+
        circ(b*1.6,1,10,light)+circ(b*1.6,1,6.8,hi)+circ(b*1.6,1,5.1,"white")+
        circ(-3+b*1.6,-2,2.5,shine)+p("M-5 -15 0 -18 5 -15 0 -14Z",shine);
      break;
    }
    case 2: { // Drifter: translucent bell and moving tendrils
      for(let i=0;i<3;i++){
        const x=6+9*i, t=i===1?b:a;
        const d=`M${x} 7 Q${x+6*t} 16 ${x+3+t*3} ${20-i*1.8} l${-4+6*t} ${6-i}`;
        body+=pair(l(d,low,8)+l(d,main,5)+l(d,hi,2)+circ(x+3+t*3,20-i*1.8,2.1,shine));
      }
      body+=pair(l("M-13 -9 -21 -23",mid,4)+l("M-13 -9 -21 -23",hi,2)+eye(-21,-23,3.2));
      body+=shell("M-29 2 Q-25 -21 0 -21 Q25 -21 29 2L35 9Q26 17 0 14Q-26 17 -35 9Z")+
        p("M-23 0Q-20 -9 0 -9Q20 -9 23 0L22 7Q-2 14 -22 7Z",glass,mid,1.5)+
        pair(g(eye(-10,1,4.6),"scale(1 1.29)")+
          p("M-25 1 -30 0 -37 6 -36 11 -25 12Z",metal,hi)+
          p("M-26 3 -31 4 -34 7 -28 6Z",shine))+
        p("M-18 -13 Q-9 -21 6 -18 Q-10 -16 -16 -11Z",shine)+l("M-19 11Q0 15 19 11",hi,1.5);
      break;
    }
    case 3: { // Hopper: separate pincers, helmet and feet
      const arm=shell("M-19 3 -29 -1 -32 -11 -37 -2 -41 -10 -42 2 -36 11 -26 13 -20 9Z")+
        p("M-40 -5 -39 3 -34 8 -28 8 -35 6Z",hi)+circ(-29,5,2.2,shine);
      body+=pair(g(arm,`rotate(${a*18} -22 5)`)+
        g(edge("M-21 6 -8 10 -13 20 -25 22 -24 18 -18 15Z")+l("M-23 20 -15 18",shine,1.7),`rotate(${-14*a} -14 10)`)+
        g(l("M-11 -10 -19 -21",hi,3)+circ(-20,-22,3.8,main)+circ(-20,-22,2,shine),`rotate(${b*6} -11 -10)`));
      body+=shell("M-27 1 -21 -12 -9 -17 9 -17 21 -12 27 1 21 12 13 16 -13 16 -21 12Z")+
        p("M-22 -2 -17 -7 17 -7 22 -2 18 8 10 11 -10 11 -18 8Z",glass,low,1.3)+
        pair(g(eye(-10,1,4.1),"scale(1 1.25)")+
          p("M-24 -3 -20 -11 -9 -15 -3 -15 -10 -12Z",shine)+l("M-20 8 -14 12 -7 13",main,2))+
        p("M-4 -15H4L2 -10H-2Z",hi);
      break;
    }
    case 4: { // Player, swept delta wings and white-hot twin ion engines
      const silver="url(#silver)";
      body=g(circ(0,6,42,halo),"scale(1.35 1)");
      body+=pair(g(p(`M-21 14H-9L-15 ${40+6*a}Z`,"url(#fire)")+
        p(`M-18 14H-12L-15 ${29+5*b}Z`,"white")+circ(-15,18,9,light),"translate(0 1)")+
        p("M-10 -11 -36 10 -40 24 -8 13Z",silver,"#bbeaff",1)+
        p("M-12 1 -37 16 -39 22 -12 12Z",mid)+p("M-21 6 -34 14 -22 10Z",hi)+
        p("M-35 -7 -38 1 -38 17 -33 15 -33 0Z",metal,hi)+
        l("M-35 -7V4","white",1.8)+
        p("M-15 -15 -22 4 -20 16 -11 16 -9 -2Z",silver,"#bdd9f4")+
        p("M-15 -11 -18 1 -13 8Z",mid)+l("M-19 16 -11 16",hi,3)+
        p("M-21 6 -19 11 -12 12 -13 8Z","#152456")+
        p("M-29 10 -22 7 -23 11 -30 14Z","#ff4d55"));
      body+=p("M0 -38 -7 -21 -13 7 -8 17 0 14 8 17 13 7 7 -21Z",silver,shine,1.5)+
        pair(p("M0 -36 -5 -16 -1 -19Z",main)+p("M-3 9 -7 6 -11 8 -7 16Z","#2a5fbb"))+
        p("M0 -21Q-7 -13 -7 0L0 6 7 0Q7 -13 0 -21Z",glass,"#172749",2)+
        p("M0 -19 -5 -8 -4 -1 0 2 4 -1 5 -8Z",metal,main)+
        l("M0 -17 -3 -7",shine,2)+eye(0,11,2);
      break;
    }
    case 5: { // Rare courier
      body+=p("M-26 2Q-19 -20 0 -20Q19 -20 26 2Z",metal,shine,1.5)+
        shell("M-42 0 -22 -7H22L42 0 40 8 19 15H-19L-40 8Z")+
        p("M-39 1Q0 6 39 1L37 6Q0 14 -37 6Z",glass)+
        p("M-15 -13Q-10 -19 6 -17Z",shine);
      for(let i=-2;i<=2;i++)body+=eye(14*i,7-Math.abs(i),i===frame-2?4.8:3);
      break;
    }
  }
  return svg(256,192,"-64 -48 128 96",body,defs);
}
// Compact 15-column original sprites for the low resolution display. Arms and feet have two poses.
const pixels=[
  ["#.....#","##...##","###.###",".######","..###.#","#.#...#","##..#..","##..##.","..#....",".###..#","##..###","#....#."],
  ["#......","##..#..","###.###","#######",".###...","..#..##",".##..##",".###...","...####","....#.#","...##.."],
  ["..#....","...#..#","....###","..#####",".##....",".#..##.","##..##.","###....","..#####","..#.#.#",".#..#..","..#..#."],
  ["....#..",".....#.","...####","#.#####","###....","###.##.","..#.##.",".##....","#..####","...#..#","..##..."],
  [".......",".......","......#","......#","...#..#","...#.##","...###.","#.####.","######.","#######","##.####","#..#..#"],
  [".....##","....###","...####",".######","###..##","##.##..","#######","...####"]
];
function retro(row,frame){
  const lines=pixels[row],colors=["#ff477d","#d496ff","#28dfff","#92ff4a","#edffff","#ffb52e"];
  let s="";
  lines.forEach((line,y)=>{
    const centre=row===4 || row===5 || (row===1?y>1&&y<10:y>=1&&y<lines.length-1);
    const full=line+(centre?"#":".")+Array.from(line).reverse().join("");
    for(let x=0;x<15;x++)if(full[x]==="#"){
      const lift=frame>=2&&row!==4&&(row===5?y===lines.length-1:(x<3||x>11)?y>3:y>=lines.length-2);
      const col=row===4&&y>8&&[4,10].includes(x)?"#31edff":colors[row];
      s+=`<rect x="${x*5-37.5}" y="${(y-lines.length/2)*5+(lift?4:0)}" width="5.1" height="5.1" fill="${col}"/>`;
    }
  });
  return svg(256,192,"-64 -48 128 96",s);
}
const mask=[".....##############.....","....################....","...##################...","..####################..",".######################.","########################","##########....##########","########........########","#######..........#######","######............######"];
function shield(mode){
  let cells="";
  if(mode){
    mask.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==="#")cells+=`<rect x="${5*x}" y="${5*y}" width="5" height="5" fill="#39fc9a"/>`}));
    return svg(360,150,"0 0 120 50",cells);
  }
  const d="M1 49V25L25 1H95L119 25V49H90L71 30H49L30 49Z";
  const defs=gradient("shield",[[0,"#67ffec",.76],[.13,"#10d9ce",.55],[.5,"#00abb1",.35],[1,"#0877b0",.2]])+
   `<pattern id="hex" width="18" height="10.392" patternUnits="userSpaceOnUse"><path d="M0 0H3L6 5.196H12L15 0H18M3 10.392L6 5.196M12 5.196L15 10.392" stroke="#33ffe3" stroke-opacity=".54" fill="none" stroke-width=".85"/></pattern>`;
  return svg(360,150,"0 0 120 50",p(d,"url(#shield)")+p(d,"url(#hex)","#1effdd",2)+
    l("M2 47V25L25 2H95L118 25V47","#cefff9",1.2)+
    l("M6 44V27L27 6H93L114 27V44M28 45L47 26H73L92 45","#23ffea",1)+
    p("M2 40 8 46H26L30 49H1ZM118 40 112 46H94L90 49H119Z","#aafffe")+
    l("M20 7 25 2H37M83 2H95L100 7M44 35 49 30H71L76 35","white",1.8),defs);
}
// A drawn wordmark rather than a dependency on a particular installed font.
function logo(){
  const letters={
    S:"M20 0H4L0 4V10L3 13H14V15H0V20H16L20 16V10L17 7H6V5H20Z",
    N:"M0 20V0H6L15 11V0H21V20H15L6 9V20Z",I:"M0 0H6V20H0Z",
    F:"M0 0H19V5H6V8H17V13H6V20H0Z",
    V:"M0 0H7L12 13 17 0H24L15 20H9Z",
    A:"M0 20 9 0H16L25 20H18L12.5 6 9 15H15L17 20Z",
    D:"M0 0H16L21 5V15L16 20H0ZM6 5V15H13L15 13V7L13 5Z",
    E:"M0 0H19V5H6V7.5H17V12.5H6V15H19V20H0Z",
    R:"M0 0H17L21 4V10L17 13L22 20H14L8 11H6V20H0ZM6 5V9H14V5Z"
  };
  let x=0,m="";
  for(const [i,c] of [..."SNIFFINVADERS"].entries()){
    m+=g(p(letters[c],i<5?"#f0f6ff":"#45faed"),"translate("+x+" 0)");
    x+=({S:22,N:23,I:8,F:21,V:21,A:26,D:23,E:21,R:23})[c];
  }
  const mark=["..##.......##..","...##.....##...","..###########..",".#############.","###.........###","###..##.##..###","###..##.##..###",".##.........##.","..###########..","..##..###..##..","..#........#..."];
  let icon="";
  for(let y=0;y<mark.length;y++)for(let x=0;x<15;x++)if(mark[y][x]==="#")
    icon+=`<rect x="${x*2.6}" y="${y*2.6}" width="2.63" height="2.63" fill="#45faed"/>`;
  return svg(1248,140,"0 0 312 35",g(icon,"translate(0 3)")+`<g fill-rule="evenodd">${g(m,"translate(54 7.5) skewX(-12)")}</g>`);
}
async function generate(){
  const plate=path.join(root,"art/horizon.png");
  await sharp(plate).webp({quality:94}).toFile(out("space.webp"));
  for(const mode of [0,1]){
    const cells=[];
    for(let row=0;row<6;row++)for(let frame=0;frame<4;frame++){
      cells.push({input:(mode?retro:sprite)(row,frame),left:frame*256,top:row*192});
    }
    await sharp({create:{width:1024,height:1152,channels:4,background:"#00000000"}}).composite(cells)
      .png().toFile(out(mode?"pixels.png":"ships.png"));
    await sharp(shield(mode)).png().toFile(out(mode?"blocks.png":"barrier.png"));
  }
  await sharp(logo()).png().toFile(out("logo.png"));
  const icon=await sharp({create:{width:192,height:192,channels:4,background:"#0a0922"}})
    .composite([{input:await sharp(sprite(3,0)).resize(264,198).extract({left:36,top:3,width:192,height:192}).png().toBuffer()}])
    .png().toBuffer();
  fs.writeFileSync(out("icon.png"),icon);
  await sharp(plate).resize(640,360).composite([
    {input:await sharp(sprite(0,1)).resize(244).toBuffer(),top:23,left:198},
    {input:await sharp(sprite(1,1)).resize(180).toBuffer(),top:63,left:48},
    {input:await sharp(sprite(3,1)).resize(180).toBuffer(),top:63,left:412},
    {input:await sharp(logo()).resize(544).toBuffer(),top:206,left:48}
  ]).png().toFile(path.join(root,"android/banner.png"));
}
generate().catch(e=>{console.error(e);process.exitCode=1});
