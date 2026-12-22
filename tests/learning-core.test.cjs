const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../dist/learning-core.js');

const root = path.join(__dirname, '..');
const course = JSON.parse(fs.readFileSync(path.join(root, 'dist/course.json'), 'utf8'));
const tasks = JSON.parse(fs.readFileSync(path.join(root, 'dist/tasks.json'), 'utf8'));
const labs = JSON.parse(fs.readFileSync(path.join(root, 'dist/labs.json'), 'utf8'));
const projects = JSON.parse(fs.readFileSync(path.join(root, 'dist/projects.json'), 'utf8'));
const checkpoints = JSON.parse(fs.readFileSync(path.join(root, 'dist/checkpoints.json'), 'utf8'));
const studyTools = JSON.parse(fs.readFileSync(path.join(root, 'dist/study-tools.json'), 'utf8'));

test('currículo, referências, pré-requisitos e IDs da trilha são íntegros', () => {
  assert.deepEqual(core.validateLearningData({course, tasks, labs, projects, checkpoints}), []);
});

test('flashcards, glossário e materiais têm IDs únicos e referências HTTPS', () => {
  assert.deepEqual(core.validateStudyTools(studyTools), []);
  assert.equal(studyTools.flashcards.length, 32);
  assert.equal(studyTools.glossary.length, 34);
  assert.ok(studyTools.resources.some(resource => resource.kind.includes('Vídeo')));
});

test('validador recusa dependências cíclicas e links não HTTPS', () => {
  const invalid = structuredClone({course, tasks, labs, projects, checkpoints});
  invalid.course.modules[0].prerequisites = [invalid.course.modules[1].id];
  invalid.course.modules[1].prerequisites = [invalid.course.modules[0].id];
  invalid.course.modules[0].lessons[0].resources[0].url = 'javascript:alert(1)';
  const errors = core.validateLearningData(invalid);
  assert.ok(errors.some(error => error.includes('ciclo')));
  assert.ok(errors.some(error => error.includes('HTTPS')));
});

test('validador recusa conteúdo pedagógico obrigatório ausente', () => {
  const invalid = structuredClone({course, tasks, labs, projects, checkpoints});
  delete invalid.course.modules[0].lessons[0].guidedExercise;
  assert.ok(core.validateLearningData(invalid).some(error => error.includes('guidedExercise')));
});

test('exportação Markdown usa placeholders e não inclui evidências privadas', () => {
  const project = projects.projects[0];
  const markdown = core.buildProjectReadme(project, {completed: ['scope'], evidence: {scope: 'token=segredo'}});
  assert.match(markdown, /^# /);
  assert.match(markdown, /\[x\] Definir escopo e entradas/);
  assert.match(markdown, /NÃO inclua senhas, tokens/);
  assert.doesNotMatch(markdown, /token=segredo/);
});

test('interface conecta aulas, laboratórios e projetos com progresso local e backup', () => {
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  for (const feature of ['id="academy"', 'id="labs"', 'id="projects"', 'id="memory"', 'id="global-search"', 'function renderFlashcard', 'function gradeLesson', 'function gradeLab', 'function updateProjectStep', 'lessonResults', 'labResults', 'projectProgress', 'flashcards', 'pathwayProgress', 'CyberLearningCore.validateStudyTools']) {
    assert.ok(html.includes(feature), `interface deve incluir ${feature}`);
  }
});

test('aplicativo Windows permite janela estreita para uso em retrato', () => {
  const windowSource = fs.readFileSync(path.join(root, 'app/CyberStudyHubWindow.cs'), 'utf8');
  assert.match(windowSource, /MinimumSize\s*=\s*new Size\(720, 600\)/);
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  assert.match(html, /min-width: 621px\) and \(max-width: 900px\)[\s\S]*?\.academy-grid, \.lab-grid, \.project-grid \{ grid-template-columns:1fr/);
});

test('app local não contém links de origem ou sincronização remota', () => {
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  const tasksData = JSON.parse(fs.readFileSync(path.join(root, 'dist/tasks.json'), 'utf8'));
  assert.ok(tasksData.every(task => !task.sourceUrl));
  assert.doesNotMatch(html, /fetch\(['"]https?:/i);
});

test('embaralhar alternativas preserva gabarito e não muta o conteúdo-fonte', () => {
  const source = {id: 'q-test', question: 'Exemplo', options: ['errada', 'certa', 'distrator'], correct: 1};
  const prepared = core.prepareQuestion(source, () => 0);
  assert.equal(source.options[1], 'certa');
  assert.equal(prepared.options.find(option => option.isCorrect).text, 'certa');
  assert.notDeepEqual(prepared.options.map(option => option.text), source.options);
});

test('avaliação registra identidade estável e prepara revisão de erros', () => {
  const questions = [
    core.prepareQuestion({id: 'q1', question: '1', options: ['sim', 'não'], correct: 0}, () => 0),
    core.prepareQuestion({id: 'q2', question: '2', options: ['sim', 'não'], correct: 1}, () => 0)
  ];
  const correctFirst = questions[0].correctId;
  const incorrectSecond = questions[1].options.find(option => option.id !== questions[1].correctId).id;
  const result = core.gradeQuestions(questions, {q1: correctFirst, q2: incorrectSecond});
  assert.equal(result.score, 1);
  assert.deepEqual(core.selectReviewItems(result.items, ['q2']).map(item => item.questionId), ['q2']);
  assert.equal(result.wrong[0].correctText, 'não');
});

test('migração antiga preserva tentativas e nota, sem reinterpretar índices embaralhados', () => {
  const migrated = core.migrateQuizRecord({attempts: 4, bestScore: 75, completed: true, answers: [0, 1]}, course.modules[0].lessons[0].quiz);
  assert.equal(migrated.attempts, 4);
  assert.equal(migrated.bestScore, 75);
  assert.equal(migrated.completed, true);
  assert.deepEqual(migrated.answers, {});
  assert.deepEqual(migrated.wrongQuestionIds, []);
  assert.equal(migrated.legacyAnswersDiscarded, true);
});

test('IDs de alternativa sobrevivem à reordenação do banco', () => {
  const question = {id: 'stable-q', question: 'Identidade', options: ['alternativa A', 'alternativa B', 'alternativa C'], correct: 1};
  const first = core.prepareQuestion(question, () => 0);
  const reorderedSource = {...question, options: [question.options[2], question.options[1], question.options[0]], correct: 1};
  const second = core.prepareQuestion(reorderedSource, () => 0.999999);
  assert.deepEqual(first.options.map(option => option.id).sort(), second.options.map(option => option.id).sort());
  assert.equal(first.correctId, second.correctId);
});

test('mesclar backups preserva melhor nota, tentativas, revisão mais recente e prática', () => {
  const merged = core.mergeQuizRecords(
    {completed: false, attempts: 2, bestScore: 75, lastAttemptAt: 100, answers: {q1: 'old'}, wrongQuestionIds: ['q1'], checklist: {a: true}, evidenceNote: 'evidência local', hintsUsed: 1},
    {completed: true, attempts: 1, bestScore: 100, lastAttemptAt: 200, answers: {q1: 'new'}, wrongQuestionIds: [], checklist: {b: true}, evidenceNote: 'evidência do backup', hintsUsed: 2},
    {lab: true}
  );
  assert.equal(merged.completed, true);
  assert.equal(merged.attempts, 2);
  assert.equal(merged.bestScore, 100);
  assert.deepEqual(merged.answers, {q1: 'new'});
  assert.deepEqual(merged.wrongQuestionIds, []);
  assert.deepEqual(merged.checklist, {a: true, b: true});
  assert.equal(merged.evidenceNote, 'evidência local');
  assert.equal(merged.practicalComplete, false);
});

test('progresso conta uma aula estruturada e sua atividade vinculada uma única vez', () => {
  const metrics = core.calculateLearningMetrics({
    tasks: [{id: 't1', daily: false}, {id: 't2', daily: false}, {id: 'daily', daily: true}],
    course: {modules: [{lessons: [{id: 'lesson1', taskId: 't1'}]}]},
    progress: {completed: {t1: 1}, lessonResults: {lesson1: {completed: true, attempts: 1}}, checkpoints: {}, labResults: {}, projectProgress: {}}
  });
  assert.equal(metrics.contentDone, 1);
  assert.equal(metrics.contentTotal, 2);
  assert.equal(metrics.passedLessons, 1);
  const assessedOnly = core.calculateLearningMetrics({
    tasks: [{id: 't1', daily: false}], course: {modules: [{lessons: [{id: 'lesson1', taskId: 't1'}]}]},
    progress: {completed: {}, lessonResults: {lesson1: {completed: true, attempts: 1}}}
  });
  assert.equal(assessedOnly.contentDone, 0);
  assert.equal(assessedOnly.passedLessons, 1);
});

test('bancos de questões usam posições corretas diversas e IDs únicos', () => {
  const questions = [...Object.values(checkpoints).flat(), ...course.modules.flatMap(module => module.lessons.flatMap(lesson => lesson.quiz)), ...labs.labs.flatMap(lab => lab.questions)];
  const distribution = questions.reduce((counts, question) => { counts[question.correct] = (counts[question.correct] || 0) + 1; return counts; }, {});
  assert.ok(Object.keys(distribution).length >= 3);
  assert.ok(distribution[0] / questions.length < 0.4);
  assert.equal(new Set(questions.map(question => question.id)).size, questions.length);
  assert.ok(questions.every(question => question.difficulty && question.wrongExplanation));
  assert.ok(new Set(questions.map(question => question.difficulty)).size >= 3);
  assert.deepEqual(course.modules.flatMap(module => module.lessons).map(lesson => lesson.quiz.length), Array(50).fill(4));
  for (const question of questions) assert.equal(new Set(question.options).size, question.options.length, `alternativas duplicadas em ${question.id}`);
});

test('laboratório só conta como concluído com aprovação, checklist e nota de evidência', () => {
  const base = {score: 3, total: 4, requiredSteps: ['a', 'b'], checklist: {a: true, b: true}, evidenceNote: 'Resumo sintético da execução.'};
  assert.equal(core.evaluateLabCompletion(base).passed, true);
  assert.equal(core.evaluateLabCompletion({...base, checklist: {a: true}}).passed, false);
  assert.equal(core.evaluateLabCompletion({...base, evidenceNote: ''}).passed, false);
  assert.equal(core.evaluateLabCompletion({...base, score: 2}).passed, false);
});

test('progressão da tarefa ligada exige aula aprovada e mantém progresso declarado separado', () => {
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  assert.match(html, /structuredLessonForTask\(task\.id\)/);
  assert.match(html, /Conclua a aula guiada e passe no questionário/);
  assert.match(html, /etapa\(s\) autodeclarada\(s\)/);
  assert.match(html, /não verificadas pelo app/);
});

test('repetição espaçada prioriza lembrar com menor intervalo para erro', () => {
  const now = Date.UTC(2026, 10, 5);
  const failed = core.scheduleFlashcard({}, 0, now);
  const recalled = core.scheduleFlashcard({}, 2, now);
  assert.equal(failed.intervalDays, 0);
  assert.equal(failed.dueAt, now);
  assert.equal(recalled.intervalDays, 1);
  assert.equal(recalled.dueAt, now + 86400000);
  assert.equal(core.scheduleFlashcard(recalled, 2, now).intervalDays, 3);
});

test('merge de backup mantém a agenda de revisão mais avançada', () => {
  const local = {one: {reviews: 4, dueAt: 500}, two: {reviews: 1, dueAt: 300}};
  const backup = {one: {reviews: 2, dueAt: 100}, two: {reviews: 1, dueAt: 400}, three: {reviews: 3, dueAt: 200}};
  assert.deepEqual(core.mergeFlashcardSchedules(local, backup), {one: local.one, two: backup.two, three: backup.three});
});

test('busca global encontra aula, termo e atividade sem executar conteúdo', () => {
  const results = core.searchLearning('menor privilégio', {course, labs, tools: studyTools, tasks});
  assert.ok(results.some(result => result.type === 'Glossário' && result.id === 'least-privilege'));
  assert.ok(results.some(result => result.type === 'Aula' && result.id === 'system-hardening'));
  assert.ok(results.every(result => typeof result.title === 'string'));
});

test('busca sem acentos inclui glossário, projetos e carreira', () => {
  const corpus = {course, labs, projects, tools: studyTools, tasks};
  assert.ok(core.searchLearning("maquina virtual", corpus).some(row => row.type === "Glossário" && row.id === "vm"));
  assert.ok(core.searchLearning("mini soc", corpus).some(row => row.type === "Projeto"));
  assert.ok(core.searchLearning("analyst", corpus).some(row => row.type === "Carreira"));
});

test('README reflete a etapa registrada no formato do aplicativo', () => {
  const project = projects.projects[0];
  const content = core.buildProjectReadme(project, {completedSteps: [project.steps[0].id], evidence: {scope: "anotação privada"}});
  assert.ok(content.includes("[x] " + project.steps[0].title));
  assert.ok(!content.includes("anotação privada"));
});

test('trilha preserva as 46 atividades e 4 práticas recorrentes com IDs originais', () => {
  assert.deepEqual(tasks.map(t => t.id), Array.from({length:50}, (_,i) => "t"+String(i+1).padStart(2,"0")));
  assert.equal(tasks.filter(t => t.daily).length, 4);
  assert.match(tasks[0].outcome,/snapshot/);
  assert.ok(course.modules.every(m=>studyTools.flashcards.some(c=>c.tags?.includes(m.id))));
});

