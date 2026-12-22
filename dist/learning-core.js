(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CyberLearningCore = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const lessonFields = ["objectives", "prerequisites", "intro", "explanation", "analogy", "example", "demonstration", "steps", "commonErrors", "guidedExercise", "independentExercise", "challenge", "quiz", "summary", "nextSteps", "resources"];
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
  const secureUrl = value => {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  };

  function validateLearningData(data) {
    const errors = [];
    const course = data?.course;
    const taskIds = new Set(Array.isArray(data?.tasks) ? data.tasks.map(task => task.id) : []);
    if (!isRecord(course) || course.schemaVersion !== 1 || !Array.isArray(course.modules) || !course.modules.length) {
      return ["course deve ter schemaVersion 1 e uma lista não vazia de módulos"];
    }
    const checkpointBank = data?.checkpoints || {};
    if (!isRecord(checkpointBank)) errors.push("checkpoints deve ser um objeto por módulo");
    Object.entries(isRecord(checkpointBank) ? checkpointBank : {}).forEach(([module, questions]) => {
      if (!Array.isArray(questions) || !questions.length) { errors.push(`checkpoint ${module}: lista de questões inválida`); return; }
      questions.forEach(question => {
        if (!/^[a-z0-9-]+$/.test(question.id || "") || !nonEmpty(question.difficulty) || !nonEmpty(question.question) || !Array.isArray(question.options) || question.options.length < 2 || new Set(question.options).size !== question.options.length || !Number.isInteger(question.correct) || question.correct < 0 || question.correct >= question.options.length || !nonEmpty(question.explanation) || !nonEmpty(question.wrongExplanation)) errors.push(`checkpoint ${module}: questão inválida`);
      });
    });
    const moduleIds = new Set();
    const lessonIds = new Set();
    course.modules.forEach((module, index) => {
      if (!isRecord(module) || !/^[a-z0-9-]+$/.test(module.id || "")) { errors.push(`módulo ${index}: id inválido`); return; }
      if (moduleIds.has(module.id)) errors.push(`id de módulo duplicado: ${module.id}`);
      moduleIds.add(module.id);
      if (!nonEmpty(module.title) || !nonEmpty(module.localModule)) errors.push(`módulo ${module.id}: título ou localModule ausente`);
      if (!Array.isArray(module.prerequisites) || !Array.isArray(module.taskIds) || !module.taskIds.length) errors.push(`módulo ${module.id}: pré-requisitos ou atividades inválidos`);
      (module.taskIds || []).forEach(id => { if (!taskIds.has(id)) errors.push(`módulo ${module.id}: atividade desconhecida da trilha ${id}`); });
      if (!Array.isArray(module.lessons) || !module.lessons.length) { errors.push(`módulo ${module.id}: nenhuma aula`); return; }
      module.lessons.forEach(lesson => {
        if (!isRecord(lesson) || !/^[a-z0-9-]+$/.test(lesson.id || "")) { errors.push(`módulo ${module.id}: aula com id inválido`); return; }
        if (lessonIds.has(lesson.id)) errors.push(`id de aula duplicado: ${lesson.id}`);
        lessonIds.add(lesson.id);
        lessonFields.forEach(field => {
          const value = lesson[field];
          if (field === "guidedExercise") {
            if (!isRecord(value) || !nonEmpty(value.task) || !nonEmpty(value.hint) || !Array.isArray(value.checklist) || !value.checklist.length) errors.push(`aula ${lesson.id}: campo guidedExercise ausente`);
            return;
          }
          if (Array.isArray(value) ? !value.length : !nonEmpty(value)) errors.push(`aula ${lesson.id}: campo ${field} ausente`);
        });
        if (lesson.taskId && !taskIds.has(lesson.taskId)) errors.push(`aula ${lesson.id}: atividade desconhecida da trilha ${lesson.taskId}`);
        if (!Array.isArray(lesson.steps) || lesson.steps.some(step => !nonEmpty(step.action) || !nonEmpty(step.why) || !nonEmpty(step.expected))) errors.push(`aula ${lesson.id}: passos incompletos`);
          if (!Array.isArray(lesson.quiz) || lesson.quiz.length < 3 || lesson.quiz.some(q => !/^[a-z0-9-]+$/.test(q.id || "") || !nonEmpty(q.difficulty) || !nonEmpty(q.question) || !Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length || !nonEmpty(q.explanation) || !nonEmpty(q.wrongExplanation))) errors.push(`aula ${lesson.id}: quiz inválido`);
        if (!Array.isArray(lesson.resources) || lesson.resources.some(resource => !nonEmpty(resource.title) || !secureUrl(resource.url) || !nonEmpty(resource.language) || !/^\d{4}-\d{2}-\d{2}$/.test(resource.verifiedAt || ""))) errors.push(`aula ${lesson.id}: referências devem ter URL HTTPS, idioma e data de verificação`);
      });
    });
    course.modules.forEach(module => (module.prerequisites || []).forEach(required => { if (!moduleIds.has(required)) errors.push(`módulo ${module.id}: pré-requisito desconhecido ${required}`); }));
    const visiting = new Set();
    const visited = new Set();
    const byId = new Map(course.modules.map(module => [module.id, module]));
    function visit(id) {
      if (visiting.has(id)) { errors.push(`ciclo de pré-requisitos detectado em ${id}`); return; }
      if (visited.has(id)) return;
      visiting.add(id);
      (byId.get(id)?.prerequisites || []).filter(required => byId.has(required)).forEach(visit);
      visiting.delete(id);
      visited.add(id);
    }
    moduleIds.forEach(visit);

    const labIds = new Set();
    (data?.labs?.labs || []).forEach(lab => {
      if (!isRecord(lab) || !/^[a-z0-9-]+$/.test(lab.id || "")) { errors.push("laboratório com id inválido"); return; }
      if (labIds.has(lab.id)) errors.push(`id de laboratório duplicado: ${lab.id}`);
      labIds.add(lab.id);
      if (!nonEmpty(lab.title) || !nonEmpty(lab.scenario) || !nonEmpty(lab.syntheticData) || !Array.isArray(lab.questions) || !lab.questions.length || !Array.isArray(lab.deliverables) || !lab.deliverables.length || !Array.isArray(lab.practicalSteps) || lab.practicalSteps.length < 2 || !nonEmpty(lab.evidencePrompt)) errors.push(`laboratório ${lab.id}: conteúdo essencial incompleto`);
      (lab.questions || []).forEach(q => { if (!/^[a-z0-9-]+$/.test(q.id || "") || !nonEmpty(q.difficulty) || !Array.isArray(q.options) || !Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length || !nonEmpty(q.explanation) || !nonEmpty(q.wrongExplanation)) errors.push(`laboratório ${lab.id}: questão inválida`); });
      (lab.resources || []).forEach(resource => { if (!secureUrl(resource.url)) errors.push(`laboratório ${lab.id}: referência não HTTPS`); });
    });

    const trainingIds = new Set(labIds);
    const linkedLabs = new Map((data?.labs?.labs || []).map(lab => [lab.id, lab]));
    for (const module of course.modules) for (const lesson of module?.lessons || []) {
      if (!lesson) continue;
      if (!nonEmpty(lesson.keyIdea) || !nonEmpty(lesson.independentSolution) || !nonEmpty(lesson.challengeSolution) ||
          !Array.isArray(lesson.concepts) || !lesson.concepts.every(nonEmpty) || !Array.isArray(lesson.examples) || !lesson.examples.length ||
          lesson.examples.some(item => ["title","scene","data","reasoning","conclusion"].some(key => !nonEmpty(item?.[key])))) {
        errors.push("Exemplo incompleto na aula " + lesson.id);
      }
      if (!Array.isArray(lesson.exercises) || !lesson.exercises.length) errors.push("Treino ausente na aula " + lesson.id);
      for (const item of Array.isArray(lesson.exercises) ? lesson.exercises : []) {
        if (!isRecord(item) || !/^[a-z0-9-]+$/.test(item.id || "") || trainingIds.has(item.id) ||
            ![item.prompt,item.hint,item.solution].every(nonEmpty) || !["short","draft","choice"].includes(item.kind) ||
            (item.kind === "short" && !nonEmpty(item.answer)) ||
            (item.kind === "choice" && (!Array.isArray(item.options) || item.options.length < 2 || !item.options.every(nonEmpty) ||
            new Set(item.options).size !== item.options.length || !Number.isInteger(item.answer) || !item.options[item.answer]))) {
          errors.push("Exercício inválido na aula " + lesson.id);
        } else trainingIds.add(item.id);
      }
      if (data?.labs && (!Array.isArray(lesson.labIds) || !lesson.labIds.length ||
          lesson.labIds.some(id => linkedLabs.get(id)?.lessonId !== lesson.id))) errors.push("Laboratório sem vínculo na aula " + lesson.id);
    }
    for (const lab of linkedLabs.values()) {
      if (!nonEmpty(lab.solution) || !Array.isArray(lab.progressiveHints) || lab.progressiveHints.length !== 3 ||
          !lab.progressiveHints.every(nonEmpty)) errors.push("Solução ou dicas ausentes em " + lab.id);
      const w = lab.workbench;
      if (!w) continue;
      if (!nonEmpty(w.prompt) || !Array.isArray(w.columns) || !w.columns.every(nonEmpty) || !Array.isArray(w.rows) ||
          !w.rows.length || w.rows.some(row => !Array.isArray(row?.cells) || row.cells.length !== w.columns.length ||
            !nonEmpty(row.cells[0]) || !row.cells.every(cell => typeof cell === "string") ||
            typeof row.include !== "boolean" || !nonEmpty(row.why)) ||
          new Set(w.rows.map(row => row.cells[0])).size !== w.rows.length) errors.push("Tabela inválida em " + lab.id);
    }

    const projectIds = new Set();
    (data?.projects?.projects || []).forEach(project => {
      if (!isRecord(project) || !/^[a-z0-9-]+$/.test(project.id || "")) { errors.push("projeto com id inválido"); return; }
      if (projectIds.has(project.id)) errors.push(`id de projeto duplicado: ${project.id}`);
      projectIds.add(project.id);
      if (!nonEmpty(project.title) || !nonEmpty(project.problem) || !nonEmpty(project.context) || !Array.isArray(project.steps) || !project.steps.length || !Array.isArray(project.acceptanceCriteria) || !project.acceptanceCriteria.length) errors.push(`projeto ${project.id}: conteúdo essencial incompleto`);
      const stepIds = new Set();
      (project.steps || []).forEach(step => {
        if (!/^[a-z0-9-]+$/.test(step.id || "") || !nonEmpty(step.title) || !nonEmpty(step.deliverable) || !nonEmpty(step.acceptance)) errors.push(`projeto ${project.id}: etapa incompleta`);
        if (stepIds.has(step.id)) errors.push(`projeto ${project.id}: etapa duplicada ${step.id}`);
        stepIds.add(step.id);
      });
    });
    const pathwayIds = new Set();
    (course.pathways || []).forEach(pathway => {
      if (!/^[a-z0-9-]+$/.test(pathway.id || "") || pathwayIds.has(pathway.id)) errors.push(`percurso profissional inválido: ${pathway.id}`);
      pathwayIds.add(pathway.id);
      if (!nonEmpty(pathway.title) || !Array.isArray(pathway.milestones) || pathway.milestones.length < 3 || pathway.milestones.some(item => !nonEmpty(item)) || !Array.isArray(pathway.completionCriteria) || pathway.completionCriteria.length < 2) errors.push(`percurso ${pathway.id}: plano guiado incompleto`);
      (pathway.resources || []).forEach(resource => { if (!secureUrl(resource.url)) errors.push(`percurso ${pathway.id}: referência não HTTPS`); });
    });
    return errors;
  }

  function validateStudyTools(data) {
    const errors = [];
    if (!isRecord(data) || data.schemaVersion !== 1) return ["study-tools deve ter schemaVersion 1"];
    for (const [field, rows] of [["flashcards", data.flashcards], ["glossary", data.glossary], ["resources", data.resources]]) {
      if (!Array.isArray(rows) || !rows.length) { errors.push(`${field}: lista vazia ou inválida`); continue; }
      const ids = new Set();
      rows.forEach(row => {
        if (!/^[a-z0-9-]+$/.test(row.id || "") || ids.has(row.id)) errors.push(`${field}: ID ausente ou duplicado ${row.id}`);
        ids.add(row.id);
        if (field === "flashcards" && (!nonEmpty(row.front) || !nonEmpty(row.back) || !nonEmpty(row.category))) errors.push(`flashcard ${row.id}: frente, verso ou categoria ausente`);
        if (field === "glossary" && (!nonEmpty(row.term) || !nonEmpty(row.definition))) errors.push(`termo ${row.id}: definição ausente`);
        if (field === "resources" && (!nonEmpty(row.title) || !nonEmpty(row.description) || !secureUrl(row.url) || !/^\d{4}-\d{2}-\d{2}$/.test(row.verifiedAt || ""))) errors.push(`recurso ${row.id}: dados ou HTTPS inválidos`);
      });
    }
    return errors;
  }

  function markdownText(value) {
    return String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\\/g, "\\\\").replace(/([`*_{}\[\]<>])/g, "\\$1").replace(/\|/g, "\\|").trim();
  }

  function buildProjectReadme(project, state = {}) {
    const complete = new Set(Array.isArray(state.completedSteps) ? state.completedSteps : Array.isArray(state.completed) ? state.completed : []);
    const lines = [
      `# ${markdownText(project.title)}`, "", markdownText(project.summary || project.problem), "",
      "> Ponto de partida: substitua campos com resultados que você realmente produziu. Antes de publicar, revise e remova dados pessoais e logs identificáveis. NÃO inclua senhas, tokens, IPs internos ou segredos.", "",
      "## Problema", "", markdownText(project.problem), "", "## Contexto profissional", "", markdownText(project.context), "",
      "## Competências demonstradas", "", ...(project.competencies || []).map(item => `- ${markdownText(item)}`), "",
      "## Tecnologias", "", ...(project.technologies || []).map(item => `- ${markdownText(item)}`), "",
      "## Plano de implementação (etapas autodeclaradas; não verificadas automaticamente)", "", ...(project.steps || []).map(step => `- [${complete.has(step.id) ? "x" : " "}] ${markdownText(step.title)} — ${markdownText(step.deliverable)}`), "",
      "## Arquitetura", "", markdownText(project.architecture || "Desenhe aqui o fluxo dos componentes e dados."), "",
      "## Como reproduzir", "", "1. Descreva o ambiente e as versões.", "2. Documente entradas de exemplo sem dados reais.", "3. Explique como executar e validar o resultado.", "",
      "## Testes e critérios de aceite", "", ...(project.acceptanceCriteria || []).map(item => `- [ ] ${markdownText(item)}`), "",
      "## Resultados e limitações", "", "Registre observações reproduzíveis, resultados obtidos e o que este projeto não demonstra.", "",
      "## Segurança e escopo", "", markdownText(project.safety || "Use apenas dados sintéticos, ambiente local próprio ou alvos com autorização explícita."), ""
    ];
    return lines.join("\n");
  }

  function shuffle(items, random = Math.random) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
      const target = Math.floor(random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  function optionIdentities(options) {
    const seen = new Set();
    return options.map((option, index) => {
      if (isRecord(option) && nonEmpty(option.id)) return option.id;
      const text = String(isRecord(option) ? option.text : option);
      let hash = 2166136261;
      for (let cursor = 0; cursor < text.length; cursor++) hash = Math.imul(hash ^ text.charCodeAt(cursor), 16777619);
      const base = `option-${(hash >>> 0).toString(36)}`;
      let id = base;
      let suffix = 2;
      while (seen.has(id)) id = `${base}-${suffix++}`;
      seen.add(id);
      return id || `option-${index + 1}`;
    });
  }

  function prepareQuestion(question, random = Math.random) {
    const identities = optionIdentities(question.options);
    const options = question.options.map((option, index) => {
      const id = identities[index];
      const text = isRecord(option) ? option.text : option;
      return {id, text: String(text), isCorrect: question.correct === index || question.correct === id};
    });
    return {...question, correctId: options.find(option => option.isCorrect)?.id, options: shuffle(options, random)};
  }

  function gradeQuestions(questions, answers = {}) {
    const prepared = questions.map(question => ({...question, correctId: question.correctId || question.options.find((option, index) => question.correct === index || question.correct === option.id)?.id}));
    const items = prepared.map(question => {
      const selectedId = answers[question.id];
      const selected = question.options.find((option, index) => (option.id || `option-${index + 1}`) === selectedId);
      const correctIndex = question.options.findIndex((option, index) => question.correctId ? option.id === question.correctId : question.correct === index || question.correct === option.id);
      const correct = correctIndex >= 0 ? question.options[correctIndex] : null;
      return {questionId: question.id, question: question.question, difficulty: question.difficulty || "", selectedId, selectedText: selected?.text ?? "Sem resposta", correctId: correct?.id ?? "", correctText: correct?.text ?? "Gabarito indisponível", isCorrect: Boolean(selected && correct && selected.id === correct.id), explanation: question.wrongExplanation || question.explanation || "Revise o conceito e tente novamente."};
    });
    const answered = items.filter(item => item.selectedId);
    return {score: items.filter(item => item.isCorrect).length, total: items.length, wrong: items.filter(item => item.selectedId && !item.isCorrect), unanswered: items.length - answered.length, items};
  }

  function selectReviewItems(items, wrongIds = []) {
    const wrong = new Set(wrongIds);
    return items.filter(item => wrong.has(item.questionId));
  }

  function migrateQuizRecord(record, questions = []) {
    if (!isRecord(record)) return null;
    const validQuestionIds = new Set(questions.map(question => question.id));
    const validOptionIds = new Map(questions.map(question => [question.id, new Set(optionIdentities(question.options))]));
    if (record.answerSchemaVersion !== 2) {
      return {...record, answers: {}, wrongQuestionIds: [], answerSchemaVersion: 2, legacyAnswersDiscarded: Number(record.attempts) > 0};
    }
    const answers = {};
    Object.entries(record.answers || {}).forEach(([questionId, optionId]) => {
      if (validQuestionIds.has(questionId) && validOptionIds.get(questionId).has(optionId)) answers[questionId] = optionId;
    });
    const graded = gradeQuestions(questions.map(question => prepareQuestion(question, () => 0.999999)), answers);
    return {...record, answers, wrongQuestionIds: graded.wrong.map(item => item.questionId), answerSchemaVersion: 2};
  }

  function mergeQuizRecords(current = {}, imported = {}, {lab = false} = {}) {
    const latest = Number(current.lastAttemptAt) >= Number(imported.lastAttemptAt) ? current : imported;
    return {
      ...latest,
      completed: Boolean(current.completed || imported.completed),
      score: Number(latest.score) || 0,
      bestScore: Math.max(Number(current.bestScore) || 0, Number(imported.bestScore) || 0),
      attempts: Math.max(Number(current.attempts) || 0, Number(imported.attempts) || 0),
      lastAttemptAt: Math.max(Number(current.lastAttemptAt) || 0, Number(imported.lastAttemptAt) || 0),
      answers: latest.answers || {},
      wrongQuestionIds: latest.wrongQuestionIds || [],
      answerSchemaVersion: 2,
      ...(lab ? {
        knowledgePassed: Boolean(current.knowledgePassed || imported.knowledgePassed),
        practicalComplete: Boolean(current.practicalComplete || imported.practicalComplete),
        hintsUsed: Math.max(Number(current.hintsUsed) || 0, Number(imported.hintsUsed) || 0),
        checklist: {...imported.checklist, ...current.checklist},
        evidenceNote: current.evidenceNote || imported.evidenceNote || ""
      } : {})
    };
  }

  function calculateLearningMetrics({tasks = [], course = {modules: []}, progress = {}} = {}) {
    const content = new Map(tasks.filter(task => !task.daily).map(task => [task.id, Boolean(progress.completed?.[task.id])]));
    const structured = (course.modules || []).flatMap(module => module.lessons || []);
    const contentDone = [...content.values()].filter(Boolean).length;
    const assessedLessons = structured.filter(lesson => progress.lessonResults?.[lesson.id]?.attempts > 0).length;
    const passedLessons = structured.filter(lesson => progress.lessonResults?.[lesson.id]?.completed).length;
    const checkpoints = Object.values(progress.checkpoints || {}).filter(record => record?.passed).length;
    const labs = Object.values(progress.labResults || {}).filter(record => record?.completed && record.practicalComplete === true).length;
    const projects = Object.values(progress.projectProgress || {}).filter(record => Array.isArray(record.completedSteps) && record.completedSteps.length > 0).length;
    const evidence = Object.values(progress.projectProgress || {}).reduce((total, record) => total + Object.values(record.evidence || {}).filter(value => typeof value === "string" && value.trim()).length, 0);
    const projectsWithEvidence = Object.values(progress.projectProgress || {}).filter(record => Object.values(record.evidence || {}).some(value => typeof value === "string" && value.trim())).length;
    return {contentDone, contentTotal: content.size, assessedLessons, passedLessons, checkpoints, labs, projects, projectsWithEvidence, evidence};
  }

  function evaluateLabCompletion({score = 0, total = 0, checklist = {}, requiredSteps = [], evidenceNote = "", threshold = 0.75} = {}) {
    const knowledgePassed = total > 0 && score >= Math.ceil(total * threshold);
    const stepsPassed = requiredSteps.length > 0 && requiredSteps.every(step => checklist[step] === true);
    const evidencePassed = typeof evidenceNote === "string" && evidenceNote.trim().length >= 20;
    return {knowledgePassed, stepsPassed, evidencePassed, passed: knowledgePassed && stepsPassed && evidencePassed};
  }

  function scheduleFlashcard(previous = {}, rating, now = Date.now()) {
    const quality = Math.max(0, Math.min(3, Math.trunc(Number(rating))));
    const repetitions = quality === 0 ? 0 : (Number(previous.repetitions) || 0) + 1;
    const intervalDays = quality === 0 ? 0 : repetitions === 1 ? 1 : repetitions === 2 ? 3 : Math.min(60, Math.round((Number(previous.intervalDays) || 3) * (quality === 1 ? 1.2 : quality === 2 ? 2 : 2.5)));
    const ease = Math.max(1.3, Math.min(2.8, (Number(previous.ease) || 2.3) + (quality === 0 ? -0.2 : quality === 1 ? -0.1 : quality === 2 ? 0 : 0.1)));
    return {repetitions, intervalDays, ease: Math.round(ease * 100) / 100, dueAt: now + intervalDays * 86400000, lastRating: quality, reviews: (Number(previous.reviews) || 0) + 1};
  }

  function mergeFlashcardSchedules(current = {}, imported = {}) {
    const merged = {...imported};
    Object.entries(current).forEach(([id, local]) => {
      const incoming = merged[id];
      if (!incoming || Number(local.reviews) > Number(incoming.reviews) || (Number(local.reviews) === Number(incoming.reviews) && Number(local.dueAt) > Number(incoming.dueAt))) merged[id] = local;
    });
    return merged;
  }

  function searchLearning(query, {course = {}, labs = {}, tools = {}, tasks = [], projects = {}} = {}) {
    const fold = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLocaleLowerCase("pt-BR");
    const normalized = fold(query);
    if (!normalized) return [];
    const entries = [
      ...tasks.map(task => ({type: "Atividade", id: task.id, title: task.title, text: [task.module, task.summary, task.outcome, task.instructions, task.phase, task.period].join(" ")})),
      ...(course.modules || []).flatMap(module => (module.lessons || []).map(lesson => ({type: "Aula", id: lesson.id, title: lesson.title, text: [module.title, lesson.title, lesson.intro, lesson.explanation, lesson.keyIdea, ...(lesson.concepts || []), ...(lesson.objectives || []), ...(lesson.examples || []).flatMap(item=>[item.title,item.scene,item.data]), ...(lesson.exercises || []).map(item=>item.prompt)].join(" ")}))),
      ...(labs.labs || []).map(lab => ({type: "Laboratório", id: lab.id, title: lab.title, text: [lab.scenario, lab.setup, lab.workbench?.prompt, lab.mode, lab.syntheticData, ...(lab.tools || []), ...(lab.prerequisites || []), ...(lab.deliverables || []), ...(course.modules || []).filter(m=>m.lessons.some(l=>l.id===lab.lessonId)).map(m=>m.title)].join(" ")})),
      ...(projects.projects || []).map(p => ({type:"Projeto",id:p.id,title:p.title,text:[p.summary,p.problem].join(" ")})),
      ...(course.pathways || []).map(p => ({type:"Carreira",id:p.id,title:p.title,text:(p.focus || []).join(" ")})),
      ...(tools.glossary || []).map(term => ({type: "Glossário", id: term.id, title: term.term, text: `${term.definition} ${term.example || ""}`})),
      ...(tools.resources || []).map(resource => ({type: "Material", id: resource.id, title: resource.title, text: `${resource.topic} ${resource.description}`}))
    ];
    return entries.filter(entry => fold(entry.title+" "+entry.text).includes(normalized))
      .sort((a,b)=>Number(fold(b.title).includes(normalized))-Number(fold(a.title).includes(normalized))).slice(0,30);
  }

  // Identificadores estáveis impedem que uma mudança na ordem troque as respostas.
  function cleanTraining(raw, course, labs) {
    const clean = {};
    if (!isRecord(raw)) return clean;
    function keep(id, value) {
      const record = raw[id];
      const at = record.updatedAt;
      clean[id] = {value, checked: record.checked === true, updatedAt: Number.isSafeInteger(at) && at > 0 && at < 4102444800000 ? at : 0};
    }
    for (const module of course.modules) for (const lesson of module.lessons) {
      for (const item of lesson.exercises || []) {
        const value = raw[item.id]?.value;
        if (typeof value !== "string") continue;
        if (item.kind === "choice" && !item.options.some((_,i) => String(i) === value)) continue;
        keep(item.id, value.slice(0, item.kind === "draft" ? 1500 : 80));
      }
    }
    for (const lab of labs.labs) {
      const value = raw[lab.id]?.value;
      if (!lab.workbench || !Array.isArray(value)) continue;
      const allowed = lab.workbench.rows.map(row=>row.cells[0]);
      keep(lab.id, allowed.filter(id => value.includes(id)));
    }
    return clean;
  }

  function mergeTraining(local = {}, incoming = {}) {
    const merged = {...incoming};
    for (const [id, item] of Object.entries(local)) {
      if (!merged[id] || item.updatedAt >= merged[id].updatedAt) merged[id] = item;
    }
    return merged;
  }

  function checkExercise(exercise, value) {
    const answer = String(value ?? "").trim();
    if (!answer || exercise.kind === "draft") return null;
    return answer.toLocaleLowerCase("pt-BR") === String(exercise.answer).toLocaleLowerCase("pt-BR");
  }

  function checkSelection(workbench, ids) {
    const selected = new Set(ids);
    const matches = workbench.rows.map(row => selected.has(row.cells[0]) === row.include);
    return {matches, correct: matches.filter(Boolean).length, total: matches.length};
  }

  return { cleanTraining, mergeTraining, checkExercise, checkSelection, validateLearningData, validateStudyTools, buildProjectReadme, shuffle, prepareQuestion, gradeQuestions, selectReviewItems, migrateQuizRecord, mergeQuizRecords, calculateLearningMetrics, evaluateLabCompletion, scheduleFlashcard, mergeFlashcardSchedules, searchLearning };
});

