const $=id=>document.getElementById(id);
const pretty=n=>Number(n).toLocaleString('en-GB');
const dateFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'2-digit'});

export function qualifies(score,list) {
  return score>0 && (list.length<10 || score>list[9].score);
}

export class Scores {
  constructor(read,save,best,posted) {
    this.save=save;
    this.best=best;
    this.posted=posted;
    this.list=read('topTen',[]);
    this.run=read('lastFinish',null);
    this.mine=read('lastPosted',null);
    this.dialog=$('scores');
    this.serial=0;
    $('dismiss').onclick=$('skip').onclick=()=>this.close();
    $('refreshScores').onclick=()=>this.refresh();
    $('enterScore').onclick=()=>this.prompt();
    $('entry').onsubmit=e=>{e.preventDefault(); this.submit();};
    $('removeScore').onclick=()=>{
      if(this.writing || !this.mine) return;
      if(!this.confirming) {
        this.confirming=true;
        $('removeScore').textContent='Yes, remove';
        this.note('Remove the highlighted score for '+this.mine.name+'?');
      } else this.submit(true);
    };
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.close();});
    this.dialog.addEventListener('close',()=>{this.confirming=false;});
    window.addEventListener('online',()=>this.refresh());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) this.refresh();});
    // Follow the other screens without disturbing name entry or a pending post.
    window.setInterval(()=>{
      if(!document.hidden && !this.open && navigator.onLine!==false) this.refresh();
    },60000);
    this.header();
    this.refresh();
  }
  get open() {return this.dialog.open;}
  close() {
    this.dialog.close();
    if(!$('shade').hidden) $('confirm').focus({preventScroll:true});
    else document.activeElement?.blur();
  }
  move(delta) {
    const buttons=[...this.dialog.querySelectorAll('button,input')].filter(el=>el.offsetWidth && !el.disabled);
    if(buttons.length) buttons[(buttons.indexOf(document.activeElement)+delta+buttons.length)%buttons.length].focus();
  }
  header() {
    const leader=this.list[0];
    const name=leader?.name??'';
    const points=String(leader?.score??this.best()).padStart(6,'0');
    if(this.headerName===name && this.headerPoints===points) return;
    this.headerName=name;
    this.headerPoints=points;
    const hall=$('hall');
    $('leaderName').textContent=name;
    $('best').textContent=points;
    hall.classList.toggle('named',!!name);
    hall.classList.toggle('long',name.length+points.length>18);
    hall.title=(leader?name+' · '+pretty(leader.score):'Best on this device')+' · High scores (S)';
  }
  note(message) {$('scoreStatus').textContent=message;}
  render() {
    this.header();
    $('localBest').textContent=pretty(this.best());
    $('leaders').replaceChildren();
    this.list.forEach((entry,index)=>{
      const tr=document.createElement('tr');
      if(entry.id===this.mine?.id) tr.className='mine';
      for(const value of [index+1,entry.name,dateFormat.format(new Date(entry.date)),pretty(entry.score)]) {
        const td=document.createElement('td');
        td.textContent=value;
        tr.append(td);
      }
      $('leaders').append(tr);
    });
    $('emptyScores').hidden=!!this.list.length;
    const eligible=qualifies(this.run?.score,this.list) && !this.run.posted;
    $('enterScore').hidden=!eligible;
    if(eligible) $('enterScore').textContent='Post '+pretty(this.run.score);
    $('removeScore').hidden=!this.list.some(row=>row.id===this.mine?.id);
    $('removeScore').textContent=this.confirming?'Yes, remove':'Remove mine';
    for(const id of ['nickname','refreshScores','enterScore','removeScore','submitScore']) $(id).disabled=!!this.writing;
  }
  show() {
    this.confirming=false;
    $('scoreHeading').textContent='High scores';
    $('standings').hidden=false;
    $('entry').hidden=true;
    this.render();
    if(!this.open) this.dialog.showModal();
    $('dismiss').focus();
    if(!this.writing) this.refresh();
  }
  finish(score) {
    if(!score) return;
    const game=this.run={score};
    this.save('lastFinish',game);
    // A background response can't steal focus from the next game.
    if(qualifies(score,this.list)) this.prompt();
    this.refresh(game);
  }
  prompt() {
    this.confirming=false;
    $('entry').hidden=false;
    $('standings').hidden=true;
    $('nickname').value='';
    this.run.prompted=true;
    this.title();
    this.note(this.online?'':'Connect to the internet to post.');
    this.render();
    if(!this.open) this.dialog.showModal();
    $('nickname').focus();
  }
  title() {
    const points=this.run.score;
    $('scoreHeading').textContent=!this.online?'Game over':points>(this.list[0]?.score??0)?'New high score!':'Top ten!';
    $('entryScore').textContent=pretty(points)+' points';
  }
  async fetchScores(body) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),7500);
    try {
      const response=await fetch('/api/scores',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
        ...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
      const data=await response.json();
      if(!response.ok||!Array.isArray(data.scores)) throw Error('Unavailable');
      return data;
    } finally {clearTimeout(timer);}
  }
  update(list) {
    this.online=true;
    this.list=list;
    this.save('topTen',list);
    this.render();
  }
  async refresh(finished=null) {
    if(this.writing) return;
    const serial=++this.serial;
    if(this.open && $('entry').hidden) this.note('Checking scores…');
    try {
      const data=await this.fetchScores();
      if(this.serial!==serial) return;
      this.update(data.scores);
      if(!this.open) {
        if(finished && this.run===finished && !finished.prompted && !$('results').hidden &&
           !$('shade').hidden && qualifies(finished.score,this.list)) this.prompt();
        return;
      }
      if(!$('entry').hidden) {
        if(!qualifies(this.run.score,this.list)) {this.table('Another player has taken the last place.');return;}
        this.title();
      }
      if(!this.confirming) this.note('');
    } catch {
      if(serial!==this.serial) return;
      this.online=false;
      if(!$('entry').hidden && this.run) this.title();
      this.note('Offline · Your personal best stays on this device.');
    }
  }
  table(message) {
    $('scoreHeading').textContent='High scores';
    $('entry').hidden=true;
    $('standings').hidden=false;
    this.render();
    this.note(message);
    if(this.open) $('dismiss').focus();
  }
  async submit(remove=false) {
    if(this.writing) return;
    const run=this.run;
    const name=$('nickname').value.normalize('NFC').trim().replace(/ +/g,' ');
    if(!remove && !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’_-]{0,15}$/u.test(name)) {
      this.note('Use 1–16 characters, starting with a letter or number.');
      $('nickname').focus();
      return;
    }
    if(!remove) {
      run.key??=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      this.save('lastFinish',run);
    }
    this.serial++;
    this.writing=true;
    this.confirming=false;
    this.render();
    this.note(remove?'Removing…':'Posting…');
    try {
      const data=await this.fetchScores(remove?{key:this.mine.key,remove:true}:{key:run.key,name,score:run.score});
      if(remove) {
        if(this.run?.key===this.mine.key) {this.run.posted=false; this.save('lastFinish',this.run);}
        this.mine=null;
      } else if(data.rank) {
        const row=data.scores[data.rank-1];
        this.mine={id:row.id,name:row.name,key:run.key};
        run.posted=true;
        if(this.run===run) this.save('lastFinish',run);
        if(this.open) this.posted();
      }
      this.save('lastPosted',this.mine);
      this.update(data.scores);
      this.table(remove?'Score removed.':data.rank?'Posted at #'+data.rank+' · '+this.mine.name:'Another player has taken the last place.');
    } catch {
      this.note('Couldn’t reach high scores. Try again when online.');
    } finally {
      this.writing=false;
      this.render();
    }
  }
}
