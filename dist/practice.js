/* Treino opcional. O estado de cada atividade é separado das notas do questionário. */
const Practice = (() => {
  "use strict";
  function button(text, style, action) {
    const node=el("button",text,style);
    node.type="button";
    node.addEventListener("click",action);
    return node;
  }
  function copy(text, style="detail-text") {
    const node=el("p","",style);
    formatInlineCode(node,text);
    return node;
  }
  function fold(title, ...children) {
    const panel=el("details","","study-fold");
    panel.append(el("summary",title),...children);
    return panel;
  }
  function bullets(items) {
    const list=el("ul","","study-list");
    for (const item of items) {
      const line=el("li");
      formatInlineCode(line,item);
      list.append(line);
    }
    return list;
  }
  function explainResources(resources) {
    const group=el("div","","reading-links");
    for (const resource of resources || []) {
      const link=el("a",resource.title+(resource.language ? " · "+resource.language : ""));
      link.href=resource.url;
      link.target="_blank";
      link.rel="noreferrer";
      group.append(link);
    }
    return group;
  }
  function extras(title, lesson) {
    const panel=fold(title);
    for (const err of lesson.commonErrors) panel.append(labeledBlock(err.problem,err.fix));
    panel.append(el("h3","Resumo","detail-label"),bullets(lesson.summary),
      el("h3","Para continuar","detail-label"),bullets(lesson.nextSteps));
    const module=courseData.modules.find(m=>m.lessons.includes(lesson));
    const related=studyToolsData.flashcards.filter(card=>card.tags?.some(tag=>[module.id,lesson.id,...module.competencies].some(term=>normalize(term).includes(normalize(tag)) || normalize(tag).includes(normalize(term))))).slice(0,4);
    if (related.length) {
      panel.append(el("h3","Revisão rápida","detail-label"));
      for (const card of related) panel.append(fold(card.front,copy(card.back)));
    }
    panel.append(el("h3","Referências","detail-label"),explainResources(lesson.resources));
    return panel;
  }
  function describeStep(node, step, index) {
    const heading=el("strong");
    formatInlineCode(heading,(index+1)+". "+step.action);
    node.append(heading,copy(step.why),copy("Resultado esperado — "+step.expected,"step-outcome"));
  }
  function linkToLab(lab, compact=false) {
    const target=button("","lab-link",()=>openLab(lab));
    const text=el("span");
    text.append(el("span",(lab.workbench?"Laboratório interativo":"Laboratório guiado")+" · "+lab.durationMinutes+" min","link-caption"));
    if (!compact) text.append(el("strong",lab.title));
    target.append(icon("flask-conical"),text,icon("arrow-right"));
    target.title=lab.title;
    target.setAttribute("aria-label","Abrir laboratório "+lab.title);
    return target;
  }
  function labLinks(lesson) {
    const panel=el("section","","lab-links");
    panel.append(el("h3","Laboratórios da aula"));
    for (const id of lesson.labIds) {
      const lab=labData.labs.find(item=>item.id===id);
      if (lab) panel.append(linkToLab(lab));
    }
    return panel;
  }
  function lessonOverview(lesson) {
    const intro=el("div","","lesson-intro");
    const lead=el("div","","lesson-lead");
    lead.append(el("p",lesson.intro,"case-prompt"));
    const actions=el("div","","practice-actions");
    const samples=el("section","","sample-list");
    samples.tabIndex=-1;
    actions.append(button("Ver exemplos resolvidos","study-button examples-jump",()=>{
      samples.focus({preventScroll:true});
      samples.scrollIntoView({block:"start"});
    }));
    const lab=labData.labs.find(item=>item.id===lesson.labIds[0]);
    if (lab) actions.append(linkToLab(lab,true));
    lead.append(actions);
    intro.append(lead,fold("Conceitos, objetivos e pré-requisitos",bullets(lesson.concepts),el("h3","O que você vai aprender","detail-label"),bullets(lesson.objectives),el("h3","Antes de começar","detail-label"),bullets(lesson.prerequisites)),
      labeledBlock("Como funciona",lesson.explanation),labeledBlock("Como aplicar",lesson.keyIdea));
    for (const [i,example] of lesson.examples.entries()) {
      const section=el("article","","worked-example");
      const header=el("div","","example-label");
      header.append(icon("book-open"),el("span","Exemplo resolvido "+(i+1)+" de "+lesson.examples.length));
      section.append(header,el("h3",example.title),copy(example.scene),el("pre",example.data),
        labeledBlock("Raciocínio",example.reasoning),copy(example.conclusion,"example-result"));
      samples.append(section);
    }
    intro.append(samples,fold("Analogia e demonstração",copy(lesson.analogy),copy(lesson.example),copy(lesson.demonstration)));
    return intro;
  }
  function remember(id,value,checked) {
    progress.training[id]={value,checked,updatedAt:Date.now()};
    saveProgress();
  }
  function trainingSection(lesson) {
    const panel=el("section","","training-section");
    const header=el("div","","training-top");
    const status=el("span","","exercise-count");
    header.append(el("h3","Treino sem nota"),status);
    panel.append(header,copy("Resolva no seu ritmo. As respostas ficam salvas neste dispositivo e entram no backup.","course-note"));
    function updateCount() {
      const count=lesson.exercises.filter(item=>progress.training[item.id]?.checked).length;
      status.textContent="Conferidos · "+count+" de "+lesson.exercises.length;
    }
    for (const [index,exercise] of lesson.exercises.entries()) panel.append(drill(exercise,index,updateCount));
    updateCount();
    panel.append(el("h3","Roteiro de prática"));
    return panel;
  }
  function drill(exercise,index,updateCount) {
    const {kind,id}=exercise;
    const saved=progress.training[id];
    const field=el("fieldset","","exercise exercise-"+kind);
    const title={short:"Resposta curta",choice:"Escolha uma opção",draft:"Explique com suas palavras"}[kind];
    const legend=el("legend",(index+1)+" · "+title);
    const question=copy(exercise.prompt,"exercise-question");
    question.id=id+"-prompt";
    field.append(legend,question);
    field.setAttribute("aria-describedby",question.id);
    let value=saved?.value || "";
    const actions=el("div","","practice-actions");
    const hint=copy(exercise.hint,"exercise-hint");
    hint.hidden=true;
    hint.id=id+"-hint";
    const suggest=button("Ver dica","study-button hint-button",()=>{
      hint.hidden=!hint.hidden;
      suggest.setAttribute("aria-expanded",String(!hint.hidden));
      suggest.textContent=hint.hidden?"Ver dica":"Ocultar dica";
    });
    suggest.setAttribute("aria-controls",hint.id);
    suggest.setAttribute("aria-expanded","false");
    const output=el("div","","practice-result");
    output.setAttribute("role","status");
    const check=button(kind==="draft"?"Comparar com o modelo":"Conferir resposta","study-button exercise-check",()=>{
      if (!value.trim()) {
        output.dataset.outcome="review";
        output.replaceChildren(el("span",kind==="choice"?"Escolha uma opção primeiro.":"Escreva uma resposta primeiro."));
        field.querySelector("input,textarea").focus();
        return;
      }
      remember(id,value,true);
      showResult();
      updateCount();
    });
    actions.append(check,suggest);
    function showResult() {
      const correct=CyberLearningCore.checkExercise(exercise,value);
      output.dataset.outcome=kind==="draft"?"model":correct?"correct":"review";
      let heading;
      if (kind==="draft") heading="Resposta de referência para comparar";
      else if (correct) heading="Resposta correta";
      else heading="Revise sua resposta. A solução é "+(kind==="choice"?exercise.options[exercise.answer]:exercise.answer)+".";
      output.replaceChildren(el("strong",heading),copy(exercise.solution));
      if (kind==="draft") output.append(copy("Compare os argumentos e ajuste sua versão. Esta resposta é de autoavaliação.","course-note"));
    }
    function edit(answer) {
      value=answer;
      output.replaceChildren();
      remember(id,value,false);
      updateCount();
    }
    if (kind==="choice") {
      exercise.options.forEach((option,i)=>{
        const label=el("label","","quiz-option");
        const input=el("input");
        input.type="radio";
        input.name="training-"+id;
        input.value=String(i);
        input.checked=value===input.value;
        input.onchange=()=>edit(input.value);
        label.append(input,el("span",option));
        field.append(label);
      });
    } else {
      const input=el(kind==="draft"?"textarea":"input","","field");
      input.setAttribute("aria-labelledby",question.id);
      input.value=value;
      input.autocomplete="off";
      input.maxLength=kind==="draft"?1500:80;
      input.placeholder=kind==="draft"?"Registre seu raciocínio sem dados pessoais.":"Sua resposta";
      input.oninput=()=>edit(input.value);
      if (kind==="short") input.onkeydown=e=>{ if (e.key==="Enter" && !e.isComposing) { e.preventDefault(); check.click(); } };
      field.append(input);
    }
    field.append(actions,hint,output);
    if (saved?.checked && value.trim()) showResult();
    return field;
  }

  function reviewPractice(lesson) {
    return fold("Comparar com as soluções da prática e do desafio",
      labeledBlock("Prática independente",lesson.independentSolution),
      labeledBlock("Desafio",lesson.challengeSolution));
  }

  function refreshLabCard(card,lab) {
    const record=progress.labResults[lab.id];
    const training=progress.training[lab.id];
    const best=record?.attempts;
    const started=Boolean(training || record?.evidenceNote || record?.hintsUsed || record?.checklist);
    const description=card.querySelector(".lab-summary");
    const button=card.querySelector("button");
    if (best) {
      description.textContent=(record.completed?"Concluído":"Em andamento")+" · melhor nota "+record.bestScore+"%";
      button.textContent=record.completed?"Revisar laboratório":"Continuar laboratório";
    } else {
      description.textContent=training?.checked?"Seleção conferida · avaliação pendente":started?"Prática em andamento":"Nenhuma tentativa registrada.";
      button.textContent=started?"Continuar laboratório":"Iniciar laboratório";
    }
  }

  function filteredLabs() {
    const query=normalize(byId("lab-search").value);
    const type=byId("lab-type").value;
    const lessons=courseData.modules.flatMap(m=>m.lessons.map(l=>({id:l.id,topic:m.title+" "+l.title})));
    return labData.labs.filter(lab=>{
      const done=Boolean(progress.labResults[lab.id]?.completed);
      if (type==="interactive" && !lab.workbench || type==="guided" && lab.workbench ||
          type==="done" && !done || type==="pending" && done) return false;
      const lesson=lessons.find(l=>l.id===lab.lessonId);
      return normalize([lab.title,lab.scenario,lab.workbench?.prompt,lesson?.topic,lab.setup,...(lab.prerequisites||[]),...(lab.tools||[]),...(lab.objectives||[])].join(" ")).includes(query);
    }).sort((a,b)=>Number(Boolean(b.workbench))-Number(Boolean(a.workbench)));
  }
  function scenario(lab) {
    const panel=el("section","","lab-scenario");
    if (lab.workbench) {
      const banner=el("div","","lesson-lead");
      banner.append(el("p",lab.scenario,"case-prompt"));
      const start=button("Resolver na tabela","study-button exercise-check",()=>{
        const tab=byId("lab-dialog").querySelector('[aria-controls="lab-part-1"]');
        tab.click();
        tab.focus();
      });
      start.append(icon("arrow-right"));
      banner.append(start);
      panel.append(banner,labeledBlock("Regra do exercício",lab.setup));
    } else {
      panel.append(labeledBlock("Cenário",lab.scenario),labeledBlock("Preparação",lab.setup),el("pre",lab.syntheticData));
    }
    if (lab.objectives?.length && lab.objectives[0]!==lab.scenario) panel.append(el("h3","Objetivos","detail-label"),bullets(lab.objectives));
    if (lab.requirements?.length) panel.append(el("h3","Materiais e pré-requisitos","detail-label"),bullets([...lab.requirements,...(lab.tools||[])]));
    for (const file of lab.sampleFiles || []) {
      const link=el("a",file.title);
      link.href=file.url;
      link.download="";
      panel.append(link);
    }
    if (lab.commands?.length) panel.append(labeledBlock("Comandos de referência",lab.commands.map(c=>typeof c==="string"?c:c.command+"\n"+(c.description||"")).join("\n\n")));
    if (lab.companion) panel.append(fold("Como praticar com Python no computador",
      copy(lab.companion),el("pre","py conferir_csv.py")));
    if (lab.resources?.length) panel.append(fold("Referências",explainResources(lab.resources)));
    return panel;
  }
  function solution(lab) {
    const panel=fold("Conferir solução comentada",copy(lab.solution));
    panel.classList.add("lab-solution");
    return panel;
  }
  function workbench(lab) {
    const {rows,columns,prompt}=lab.workbench;
    const saved=progress.training[lab.id];
    const selected=new Set(saved?.value || []);
    const panel=el("section","","workbench");
    const header=el("div","","example-label");
    header.append(icon("flask-conical"),el("span","Prática interativa · "+rows.length+" registros"));
    panel.append(header,el("h3",prompt),copy(lab.setup,"table-rule"));
    const scroller=el("div","","table-wrap");
    scroller.tabIndex=0;
    scroller.setAttribute("role","region");
    scroller.setAttribute("aria-label","Amostra de dados fictícios");
    const table=el("table","","practice-table");
    table.setAttribute("aria-label",prompt);
    const head=table.createTHead().insertRow();
    for (const title of columns) {
      const th=el("th",title);
      th.scope="col";
      head.append(th);
    }
    const body=table.createTBody();
    const count=el("span","","course-note selection-count");
    const actions=el("div","","practice-actions table-actions");
    const output=el("div","","practice-result");
    output.setAttribute("role","status");
    const review=el("ol","","feedback-rows");
    const boxes=[];
    const check=button("Conferir seleção","study-button exercise-check",()=>{
      remember(lab.id,[...selected],true);
      compare();
      output.scrollIntoView({block:"nearest"});
    });
    const clear=button("Recomeçar","study-button",()=>{
      selected.clear();
      boxes.forEach(input=>{input.checked=false;});
      edit();
      boxes[0].focus({preventScroll:true});
    });
    actions.append(check,clear,count);
    scroller.append(table);
    panel.append(scroller,actions,output,review);
    function updateCount() {
      count.textContent="Seleção · "+selected.size+" de "+rows.length;
      clear.disabled=!selected.size && !review.childElementCount;
    }
    function edit() {
      output.replaceChildren();
      review.replaceChildren();
      for (const tr of body.rows) delete tr.dataset.match;
      updateCount();
      remember(lab.id,[...selected],false);
    }
    function compare() {
      const result=CyberLearningCore.checkSelection(lab.workbench,selected);
      const all=result.correct===result.total;
      output.dataset.outcome=all?"correct":"review";
      output.replaceChildren(el("strong",result.correct+" de "+result.total+" decisões corretas. "+(all?"Você acertou todas as linhas.":"Confira os critérios abaixo e tente novamente.")));
      review.replaceChildren();
      rows.forEach(({cells,include,why},i)=>{
        const good=result.matches[i];
        const action=good?(include?"Marcado corretamente":"Fora da seleção, correto"):(include?"Faltou marcar":"Desmarque este registro");
        const line=el("li");
        line.dataset.match=body.rows[i].dataset.match=String(good);
        line.append(el("strong",cells[0]+" · "+action),copy(why));
        review.append(line);
      });
      updateCount();
    }
    for (const {cells} of rows) {
      const tr=body.insertRow();
      const id=cells[0];
      const rowhead=el("th");
      rowhead.scope="row";
      const label=el("label");
      const input=el("input");
      input.type="checkbox";
      input.checked=selected.has(id);
      input.onchange=()=>{
        if (input.checked) selected.add(id); else selected.delete(id);
        edit();
      };
      boxes.push(input);
      label.append(input,el("span",id));
      rowhead.append(label);
      tr.append(rowhead);
      for (const value of cells.slice(1)) tr.append(el("td",value || "(vazio)"));
      tr.onclick=event=>{
        if (!event.target.closest("label,input") && !window.getSelection()?.toString()) input.click();
      };
    }
    updateCount();
    if (saved?.checked) compare();
    return panel;
  }

  return {reviewPractice, refreshLabCard, lessonOverview, trainingSection, describeStep, labLinks, extras, filteredLabs, scenario, workbench, solution};
})();

