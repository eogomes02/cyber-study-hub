const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../dist/learning-core.js');
const course = require('../dist/course.json');
const tasks = require('../dist/tasks.json');
const labs = require('../dist/labs.json');
const lessons = course.modules.flatMap(m=>m.lessons);
const interactive = labs.labs.filter(lab=>lab.workbench);

test('cada aula associa exemplos, três modalidades de treino e um laboratório interativo próprio', () => {
  const linked = lessons.flatMap(lesson=>lesson.labIds);
  assert.deepEqual(linked.slice().sort(),labs.labs.map(l=>l.id).sort());
  assert.equal(lessons.length, interactive.length);
  const prompts = new Set();
  for (const lesson of lessons) {
    assert.ok(lesson.examples.length >= 2);
    assert.deepEqual(lesson.exercises.map(x=>x.kind), ['short','choice','draft']);
    assert.ok(interactive.some(l=>l.id===lesson.labIds[0] && l.lessonId===lesson.id));
    for (const exercise of lesson.exercises) {
      assert.ok(!prompts.has(exercise.prompt));
      prompts.add(exercise.prompt);
      assert.ok(exercise.hint && exercise.solution);
    }
    const task = tasks.find(t=>t.id===lesson.taskId);
    assert.equal(task.module, course.modules.find(m=>m.lessons.includes(lesson)).localModule);
  }
});

test('treino distingue resposta curta, alternativa de índice zero e autoavaliação', () => {
  for (const lesson of lessons) {
    const [short,choice,draft] = lesson.exercises;
    assert.equal(core.checkExercise(short,'  '+short.answer.toLowerCase()+'  '),true);
    assert.equal(core.checkExercise(short,'resposta errada'),false);
    assert.equal(core.checkExercise(short,'  '),null);
    assert.equal(core.checkExercise(draft,draft.solution),null);
    for (let i=0; i<choice.options.length; i++) {
      assert.equal(core.checkExercise(choice,String(i)),i===choice.answer);
    }
  }
});

test('gabaritos independentes para as nove tabelas e devolutiva por linha', () => {
  const answers = {
    'permissoes-caderno':['guia.txt','diario.txt','indice.txt'],
    'git-tres-versoes':['README.md','teste.csv','antigo.txt'],
    'rede-etapas-portal':['R4','R5'],
    'cia-boletins':['A','D','E'],
    'python-qualidade-csv':['P3','P4','P5'],
    'soc-lote-unico':['S2','S4','S5'],
    'baseline-excecoes':['M2','M4'],
    'linha-tempo-utc':['I2','I3','I4'],
    'nuvem-matriz-pedidos':['N1','N6']
  };
  for (const {workbench:w,id,questions} of interactive.filter(x=>answers[x.id])) {
    const expected=answers[id];
    const result=core.checkSelection(w,expected);
    assert.equal(result.correct,w.rows.length,id);
    assert.equal(core.checkSelection(w,expected.slice(1)).correct,w.rows.length-1);
    assert.equal(core.checkSelection(w,[]).correct,w.rows.length-expected.length);
    assert.ok(w.rows.every(row=>row.why.length>15));
    assert.equal(questions.length,4);
    const prepared=questions.map(q=>core.prepareQuestion(q,()=>0.2));
    const marked=Object.fromEntries(prepared.map(q=>[q.id,q.correctId]));
    assert.equal(core.gradeQuestions(questions.map(q=>core.prepareQuestion(q,()=>0.6)),marked).score,4);
  }
});

test('materiais locais existem, usam caminhos internos e correspondem aos dados exibidos', () => {
  const folder = path.resolve(__dirname,'../dist');
  assert.equal(new Set(labs.labs.map(l=>l.challenge)).size,labs.labs.length);
  for (const lab of labs.labs) {
    assert.ok(lab.sampleFiles.length && lab.solution);
    for (const file of lab.sampleFiles) {
      assert.match(file.url,/^\.\/samples\/[\w.-]+$/);
      assert.ok(fs.statSync(path.resolve(folder,file.url)).size>0);
    }
    const sample=fs.readFileSync(path.resolve(folder,lab.sampleFiles[0].url),'utf-8').trim();
    assert.equal(sample.replace(/\r/g,''),lab.syntheticData.trim().replace(/\r/g,''),lab.id);
  }
});

test('backup antigo e treino incompleto respeitam IDs válidos e a edição mais recente', () => {
  assert.deepEqual(core.cleanTraining(undefined,course,labs),{});
  const [short, choice, draft]=lessons.find(l=>l.taskId==="t04").exercises;
  const lab=interactive[0];
  const raw={
    unknown:{value:"ignorar"},
    [short.id]:{value:"664",checked:true,updatedAt:420},
    [choice.id]:{value:"200"},
    [draft.id]:{value:"a".repeat(2400)},
    [lab.id]:{value:["guia.txt","inexistente","guia.txt"],checked:"false"}
  };
  const clean=core.cleanTraining(raw,course,labs);
  assert.equal(clean.unknown,undefined);
  assert.equal(clean[choice.id],undefined);
  assert.equal(clean[draft.id].value.length,1500);
  assert.equal(clean[lab.id].checked,false);
  assert.deepEqual(clean[lab.id].value,['guia.txt']);
  const other={[short.id]:{value:'640',checked:false,updatedAt:419}};
  assert.deepEqual(core.mergeTraining(other,clean),clean);
  assert.deepEqual(core.mergeTraining(clean,other),clean);
});

test('busca encontra os exemplos e as ferramentas dos laboratórios',()=>{
  const rows=core.searchLearning('python',{course,labs});
  assert.ok(rows.some(r=>r.id==='auth-log-triage-01'));
  assert.ok(rows.some(r=>r.id==='python-qualidade-csv'));
  assert.ok(core.searchLearning('o alerta repetido',{course,labs}).some(r=>r.id==='blue-team-detection'));
});

test('conteúdo com linha duplicada, exercício quebrado ou referência órfã é recusado',()=>{
  const data=structuredClone({course,tasks,labs});
  const lesson=data.course.modules[0].lessons[0];
  const table=data.labs.labs.find(l=>l.workbench).workbench;
  table.rows.push({...table.rows[0]});
  lesson.exercises[1].answer=999;
  lesson.labIds.push('missing');
  const errors=core.validateLearningData(data);
  for (const prefix of ['Tabela inválida','Exercício inválido','Laboratório sem vínculo']) assert.ok(errors.some(e=>e.startsWith(prefix)));
});

test('todas as atividades possuem aula e laboratório, incluindo as rotinas',()=>{
 assert.deepEqual(lessons.map(l=>l.taskId),tasks.map(t=>t.id));
 assert.equal(interactive.length,50);
 for(const {workbench:w} of interactive){
  const ids=w.rows.filter(r=>r.include).map(r=>r.cells[0]);
  assert.ok(ids.length && ids.length<w.rows.length);
  assert.equal(core.checkSelection(w,ids).correct,w.rows.length);
 }
});

