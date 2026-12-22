// Navegação e painel local. Os dados e a persistência são os mesmos do curso.
const byId = id => document.getElementById(id);
const titles = {
  overview: ['Visão geral', ''],
  roadmap: ['Minha trilha', 'Explore as três fases e escolha o que estudar em cada semana.'],
  tasks: ['Atividades', 'Filtre por assunto, período ou situação para organizar seu estudo.'],
  progress: ['Meu progresso', 'Acompanhe o tempo de estudo, o histórico e os resultados das avaliações.'],
  academy: ['Academia', 'Aulas guiadas com exemplos, exercícios e questionários.'],
  labs: ['Laboratórios', 'Pratique com cenários simulados e registre suas evidências.'],
  projects: ['Projetos', 'Monte seu portfólio por etapas e exporte um README para cada projeto.'],
  career: ['Carreira', 'Explore áreas de atuação e prepare suas respostas para entrevistas.'],
  memory: ['Revisão', 'Exercite a memória com revisões espaçadas.'],
  glossary: ['Glossário', 'Consulte os conceitos usados nas aulas e nos laboratórios.'],
  resources: ['Materiais', 'Referências externas que abrem no navegador. Confira as condições de acesso de cada site.'],
  backup: ['Dados e backup', 'Os estudos ficam salvos neste computador, sem sincronização externa.']
};
const stages = [
  {name:'Fundação', time:'Semanas 1–8', icon:'square-terminal', topics:'Linux, Git, redes e Python'},
  {name:'Blue Team', time:'Semanas 9–16', icon:'shield-check', topics:'Monitoramento, proteção e resposta'},
  {name:'Cloud e carreira', time:'Semanas 17–24', icon:'cloud', topics:'Nuvem, portfólio e entrevistas'}
];
const moduleIcons = ['square-terminal','network','shield-check','file-code','radar','shield-plus','fingerprint','cloud'];
const narrow = matchMedia('(max-width: 990px)');

function icon(name, className = '') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icon ' + className);
  svg.setAttribute('aria-hidden','true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', './assets/icons.svg#' + name);
  svg.append(use);
  return svg;
}
function labelIcon(name, text, cls = '') {
  const tag = el('span','',cls);
  tag.append(icon(name),document.createTextNode(text));
  return tag;
}
function menuOpen(open, restore = true) {
  const visible = narrow.matches && open;
  const nav = byId('navigation');
  document.body.classList.toggle('with-menu',visible);
  byId('scrim').hidden = !visible;
  byId('open-menu').setAttribute('aria-expanded', String(visible));
  nav.inert = narrow.matches && !visible;
  byId('main').inert = visible;
  if (visible) byId('close-menu').focus();
  else if (restore && narrow.matches) byId('open-menu').focus();
}
function showView(initial = false) {
  const hash = location.hash.slice(1);
  const page = Object.hasOwn(titles,hash) ? hash : 'overview';
  menuOpen(false,false);
  document.querySelectorAll('.view').forEach(view => view.hidden = view.id !== page);
  document.querySelectorAll('.nav-link').forEach(link => {
    if(link.hash === '#' + page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  document.title = titles[page][0] + ' | Cyber Study Hub';
  const heading = byId('page-title'), subtitle = byId('subtitle');
  heading.textContent = titles[page][0];
  subtitle.textContent = titles[page][1];
  if (page === 'overview') {
    const now = new Date(), hour = now.getHours();
    subtitle.dataset.day = now.toDateString();
    heading.textContent = (hour < 5 ? 'Boa noite' : hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite') + '!';
    const date = now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    subtitle.replaceChildren(icon('calendar-days'), document.createTextNode(date[0].toUpperCase()+date.slice(1)));
  }
  if(page === 'progress') renderProgress();
  if(!initial && (page === 'memory' || page === 'overview')) {
    const due = dueCards();
    if (!activeFlashcardId || !due.some(card => card.id === activeFlashcardId)) renderFlashcard();
  }
  if (!initial) heading.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
}
function go(page) {
  if (location.hash === '#' + page) showView();
  else location.hash = page;
}
function updateDay() {
  if (document.hidden || !tasks.length) return;
  if (!byId('overview').hidden) {
    const date = new Date();
    if (byId('subtitle').dataset.day !== date.toDateString()) {
      byId('subtitle').dataset.day = date.toDateString();
      showView(true);
      renderProgress();
    }
  }
  if (dueCards().length !== Number(byId('due-badge').textContent)) renderFlashcard();
}
function installWorkspace() {
  window.addEventListener('hashchange', () => showView());
  byId('open-menu').onclick = () => menuOpen(true);
  byId('close-menu').onclick = byId('scrim').onclick = () => menuOpen(false);
  narrow.addEventListener('change', () => menuOpen(false,false));
  document.querySelectorAll('a[href^="#"]:not(.skip-link)').forEach(link => link.addEventListener('click', event => {
    if (!event.ctrlKey && !event.shiftKey && !event.metaKey) {
      event.preventDefault();
      go(link.hash.slice(1));
    }
  }));
  document.querySelector('.skip-link').onclick = event => {event.preventDefault(); byId('page-title').focus()};
  document.querySelectorAll('dialog').forEach(box => box.addEventListener('click', event => {
    if (event.target === box) {
      const r=box.getBoundingClientRect();
      if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) box.close();
    }
  }));
  byId('open-search').onclick = () => {
    menuOpen(false,false);
    byId('global-search').value = '';
    renderGlobalSearch();
    byId('search-dialog').showModal();
    byId('global-search').focus();
  };
  window.addEventListener('keydown', event => {
    if(event.key === 'Escape' && document.body.classList.contains('with-menu')) menuOpen(false);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
      event.preventDefault(); byId('open-search').click();
    }
  });
  byId('search-dialog').addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); byId('search-dialog').close(); return; }
    const options = [byId('global-search'),...byId('global-results').querySelectorAll('button')];
    const i = options.indexOf(document.activeElement);
    if (event.key === 'Enter' && i === 0 && options[1]) { event.preventDefault(); options[1].click(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      options[(i + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length].focus();
    }
  });
  byId('status-filter').onchange = render;
  byId('routine-note').onclick = () => setTaskFilter(tasks.find(task => task.daily)?.phase || '');
  byId('active-study-title').onclick = () => {
    const selected = tasks.find(t => t.id === progress.activeSession?.taskId);
    if(selected) openTask(selected);
  };
  document.addEventListener('visibilitychange',updateDay);
  buildPhaseCards();
  showView(true);
}

function setTaskFilter(name, period='') {
  phase = name;
  byId('search').value = '';
  byId('period-filter').value = period;
  byId('status-filter').value = '';
  document.querySelectorAll('.filter').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.phase === phase)));
  render();
  go('tasks');
}
function phaseTasks(index) {
  return courseTasks().filter(t => t.phase.startsWith('Fase ' + index + ' '));
}
function buildPhaseCards() {
  stages.forEach((stage,i) => {
    const group = phaseTasks(i+1);
    const card = el('button','','phase-card tone-' + i);
    const head = el('span','','stage-head');
    const labels = el('span','','stage-title');
    labels.append(el('span','Fase ' + (i+1) + ' · ' + stage.time),el('strong',stage.name));
    const badge = el('span','','stage-icon');
    badge.append(icon(stage.icon));
    head.append(badge, labels, icon('chevron-right'));
    const bottom = el('span','','stage-bottom');
    const count = el('span'); count.dataset.phaseLabel = i+1;
    const pct = el('span'); pct.id = 'stage-pct-' + (i+1);
    bottom.append(count,pct);
    const track = el('span','','mini-track'), fill = el('span','','mini-fill');
    fill.dataset.phaseFill = i+1;
    track.append(fill);
    card.append(head, bottom, track);
    card.onclick = () => setTaskFilter(group[0]?.phase || '');
    byId('phase-list').append(card);
  });
}
function buildTimeline() {
  const list = byId('timeline');
  list.replaceChildren();
  stages.forEach((stage,i) => {
    const group=phaseTasks(i+1);
    const section=el('article','','panel timeline-phase tone-'+i);
    const title=el('h3','Fase '+(i+1)+' · '+stage.name);
    title.prepend(icon(stage.icon));
    section.append(title,el('p',stage.topics));
    const buckets = [...new Set(group.map(task => task.period))];
    buckets.forEach(period => {
      const items = group.filter(task => task.period===period);
      const button = el('button','','week-row');
      const main=el('span');
      main.append(el('strong',period),el('span',items[0].module));
      const done=items.filter(t=>progress.completed[t.id]).length;
      button.append(main,el('span',done+' / '+items.length),icon(done===items.length?'circle-check':'chevron-right'));
      button.onclick=()=>setTaskFilter(items[0].phase,period);
      section.append(button);
    });
    list.append(section);
  });
}
function updateDashboard(next, metrics, percentage) {
  const active = tasks.find(t=>t.id===progress.activeSession?.taskId);
  const focus = active || next;
  byId('overall-done').textContent = metrics.contentDone + ' de ' + metrics.contentTotal;
  byId('overall-percent').textContent = percentage + '%';
  byId('donut-fill').setAttribute('stroke-dasharray',percentage+' 100');
  document.querySelector('.donut').setAttribute('aria-valuenow',percentage);
  byId('overall-streak').textContent=byId('course-streak').textContent;
  byId('overall-time').textContent=byId('course-time').textContent;
  byId('focus-label').textContent=active ? 'Sessão em andamento' : next ? (progress.started[next.id] ? 'Continue estudando' : 'Próxima atividade') : 'Trilha concluída';
  byId('focus-title').textContent=focus?.title || 'Você concluiu a trilha!';
  byId('focus-copy').textContent=focus?.summary || (focus?.outcomeLabel ? focus.outcomeLabel+' — '+focus.outcome : focus?.outcome) || 'Revise os conceitos e registre as evidências que faltam no seu portfólio.';
  byId('focus-action').textContent=focus ? (progress.started[focus.id] ? 'Continuar atividade' : 'Abrir atividade') : 'Revisar cartões';
  byId('focus-period').textContent = focus ? (focus.daily ? 'Inglês' : 'Fase '+focus.phase.split(' ')[1]) + '  ·  ' + focus.period : '';
  byId('focus-button').onclick = () => focus ? openTask(focus) : go('memory');
  byId('focus-button').disabled=false;
  byId('course-next-label').onclick = () => next ? openTask(next) : go('memory');
  const upcoming = courseTasks().filter(t => t !== focus && !progress.completed[t.id]).slice(0,3);
  byId('upcoming-title').textContent = upcoming.length ? 'Próximas atividades' : 'Práticas recorrentes';
  const rows = upcoming.length ? upcoming : tasks.filter(t=>t.daily);
  byId('upcoming-list').replaceChildren(...rows.map(task => {
    const row = el('button','','upcoming-row');
    const meta = el('span','','next-caption');
    meta.append(el('strong',task.title),el('span',task.module));
    const tag=el('span','','task-symbol');
    tag.append(icon(taskIcon(task)));
    row.append(tag,meta,el('span',task.period,'time-label'),icon('chevron-right'));
    row.onclick = () => openTask(task);
    return row;
  }));
  buildTimeline();
}
function taskIcon(task) {
  const first = {t01:'monitor',t02:'clipboard',t03:'refresh-cw',t04:'square-terminal',t05:'flag',t06:'git-branch',t07:'folder-code',t08:'briefcase-business'};
  return first[task.id] || (task.daily ? 'languages' : moduleIcons[courseModules().indexOf(task.module)] || 'book-open');
}


function normalize(value) {
  return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}
function renderGlobalSearch() {
  const q=byId('global-search').value.trim();
  const list=byId('global-results');
  const rows = q ? CyberLearningCore.searchLearning(q, {course:courseData,labs:labData,tools:studyToolsData,tasks,projects:projectData}) :
    Object.keys(titles).filter(id=>id!=='overview').map(id=>({type:'Seção',id,title:titles[id][0]}));
  const typeIcons={'Seção':'layout-dashboard','Aula':'graduation-cap','Laboratório':'flask-conical','Material':'book-open','Atividade':'list-checks','Glossário':'library-big','Projeto':'folder-code','Carreira':'briefcase-business'};
  list.replaceChildren(...rows.map(item => {
    const button=el('button','','search-result');
    button.append(icon(typeIcons[item.type]),el('strong',item.title),el('span',item.type),icon('chevron-right'));
    button.onclick=()=>{
      byId('search-dialog').close();
      if(item.type==='Seção') go(item.id);
      if(item.type==='Atividade') openTask(tasks.find(t=>t.id===item.id));
      if(item.type==='Aula') {
        const module=courseData.modules.find(m=>m.lessons.some(l=>l.id===item.id));
        openLesson(module,module.lessons.find(l=>l.id===item.id));
      }
      if(item.type==='Laboratório') openLab(labData.labs.find(l=>l.id===item.id));
      if(item.type==='Glossário') {
        byId('glossary-search').value=item.title; renderGlossary(item.title); go('glossary');
      }
      if(['Material','Projeto','Carreira'].includes(item.type)) {
        const id={'Material':'resources','Projeto':'projects','Carreira':'career'}[item.type];
        go(id);
        const target = byId(id).querySelector('[data-entry="'+CSS.escape(item.id)+'"]');
        if (target) requestAnimationFrame(()=>requestAnimationFrame(()=>{
          const control=target.querySelector('summary') || target;
          control.focus({preventScroll:true});
          target.scrollIntoView({block:'center'});
          if (target.querySelector('details')) target.querySelector('details').open=true;
        }));
      }
    };
    return button;
  }));
  if(!rows.length) list.append(el('p','Nenhum resultado. Tente outro termo.','empty'));
  list.scrollTop=0;
}

function dueCards() {
  return studyToolsData.flashcards.filter(c=>!progress.flashcards[c.id]?.dueAt || progress.flashcards[c.id].dueAt<=Date.now());
}
function updateMiniCard(card,count) {
  const controls=byId('mini-controls'), badge=byId('due-badge');
  badge.hidden=!count;
  badge.textContent=count;
  badge.setAttribute('aria-label',count+' cartões para revisar');
  const panel=byId('mini-question');
  panel.replaceChildren();
  controls.replaceChildren();
  const category=labelIcon('layers', card?.category || 'Em dia','card-tag');
  panel.append(category,el('strong',card?.front || 'Revisões concluídas!'));
  if (!card) {
    panel.append(el('p',byId('flashcard-next').textContent));
    const button=el('a','Explorar glossário','button'); button.href='#glossary'; controls.append(button);
  } else if (!flashcardRevealed) {
    const reveal=el('button','Mostrar resposta','button reveal');
    reveal.prepend(icon('eye'));
    reveal.onclick=() => {revealFlashcard(); controls.querySelector('button')?.focus({preventScroll:true});};
    controls.append(reveal);
  } else {
    panel.append(el('p',card.back));
    ['Errei','Difícil','Lembrei','Fácil'].forEach((label,rating)=>{
      const rate=el('button',label,'study-button');
      rate.dataset.score=rating;
      rate.onclick=() => {rateFlashcard(rating);controls.querySelector('button, a')?.focus({preventScroll:true});};
      controls.append(rate);
    });
  }
}
function sectionIcon(card,name,index) {
  const mark=el('span','','topic-icon tone-'+index%3);
  mark.append(icon(name));
  card.prepend(mark);
}
function organizeProjects(card, project) {
  card.dataset.entry=project.id;
  sectionIcon(card,'folder-code',projectData.projects.indexOf(project));
  const parts=el('details','','project-steps');
  parts.append(el('summary','Etapas e evidências'));
  const body=[...card.children].filter(node=>node.matches('.detail-block,.project-step,button'));
  parts.append(...body);
  card.append(parts);
}
function refreshProjectCount(id) {
  const data=progress.projectProgress[id];
  const tag=byId('project-list').querySelector('[data-entry="'+CSS.escape(id)+'"] > .learning-eyebrow:last-of-type');
  const evidence = Object.values(data.evidence).filter(s=>s.trim()).length;
  if(tag) tag.textContent=data.completedSteps.length+' etapa(s) autodeclarada(s) · '+evidence+' evidência(s) registrada(s)';
}

// Cada seção do leitor conserva os controles originais e as respostas ao mudar de aba.
function prepareReader(kind, splitPoints, labels, reopen) {
  const container=byId(kind+'-body'), dialog=byId(kind+'-dialog');
  const nodes=[...container.children];
  const sectionBar=el('div','','reader-tabs');
  sectionBar.setAttribute('role','group');
  sectionBar.setAttribute('aria-label','Partes do estudo');
  const parts=labels.map((label,i)=>{
    const panel=el('section','','reader-part');
    panel.id=kind+'-part-'+i; panel.setAttribute('aria-label',label);
    const button=el('button',label);
    button.setAttribute('aria-controls',panel.id);
    button.onclick=()=>switchPart(i);
    sectionBar.append(button);
    return panel;
  });
  const scrollPositions=labels.map(()=>0);
  let current=-1;
  function switchPart(active) {
    if (current >= 0) scrollPositions[current]=container.scrollTop;
    current=active;
    parts.forEach((panel,i)=>{
      panel.hidden=i!==active;
      sectionBar.children[i].setAttribute('aria-pressed',String(i===active));
    });
    container.scrollTop=scrollPositions[active];
  }
  let pointer=0;
  for (const node of nodes) {
    if (pointer<splitPoints.length && splitPoints[pointer](node)) pointer++;
    parts[pointer].append(node);
  }
  parts.forEach((part,i)=>{
    if(i===parts.length-1) return;
    const next=el('button','Ir para '+labels[i+1].toLocaleLowerCase('pt-BR'),'button reader-next');
    next.append(icon('arrow-right'));
    next.onclick=()=>{switchPart(i+1);sectionBar.children[i+1].focus()};
    part.append(next);
  });
  dialog.querySelector('.reader-tabs')?.remove();
  container.before(sectionBar);
  container.replaceChildren(...parts);
  switchPart(0);
  dialog.retry=()=>{reopen();dialog.querySelector('.reader-tabs').lastElementChild.click()};
}
function finishGrading(kind, graded) {
  const result=byId(kind+'-quiz-result');
  const part=result.closest('.reader-part');
  const submit=part.querySelector('button.button.primary');
  part.querySelectorAll('.mistakes,.previous-result,.retry-quiz').forEach(node=>node.remove());
  renderQuestionReview(part,graded.items);
  const retry=el('button','Tentar novamente','button retry-quiz');
  retry.type='button';
  retry.onclick=()=>byId(kind+'-dialog').retry();
  if(submit) submit.remove();
  result.after(retry);
  result.scrollIntoView({block:'center'});
}
function formatInlineCode(target, text) {
  const clean=String(text || '').replaceAll('\\'+String.fromCharCode(96), String.fromCharCode(96));
  const chunks=clean.split(String.fromCharCode(96));
  target.replaceChildren(...chunks.map((part,index)=>index%2 ? el('code',part) : document.createTextNode(part)));
}




