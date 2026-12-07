/**
 * Prisma Seeder for AI Learning / Mentorship Platform
 * Generated from schema.prisma
 *
 * Usage:
 *   npx ts-node prisma/seed.ts
 *   or add to package.json: "prisma": { "seed": "ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts" }
 *
 * Password for all users: password123 (bcrypt hashed)
 * Roles: ADMIN | TEAM | MENTOR
 */

import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const PASSWORD_PLAIN = 'password123';
const SALT_ROUNDS = 10;

async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

async function main() {
  console.log('🌱 Starting seed...\n');

  // ─────────────────────────────────────────────
  // 1. USERS (5) — ADMIN | TEAM | MENTOR
  // ─────────────────────────────────────────────
  const passwordHash = await hashPassword(PASSWORD_PLAIN);

  const usersData = [
    {
      email: 'admin1@example.com',
      full_name: 'Admin One',
      system_role: 'ADMIN',
      status: 'ACTIVE',
      email_verified_at: new Date(),
    },
    {
      email: 'admin2@example.com',
      full_name: 'Admin Two',
      system_role: 'ADMIN',
      status: 'ACTIVE',
      email_verified_at: new Date(),
    },
    {
      email: 'team1@example.com',
      full_name: 'Team Member One',
      system_role: 'TEAM',
      status: 'ACTIVE',
      email_verified_at: new Date(),
    },
    {
      email: 'mentor1@example.com',
      full_name: 'Mentor One',
      system_role: 'MENTOR',
      status: 'ACTIVE',
      email_verified_at: new Date(),
    },
    {
      email: 'mentor2@example.com',
      full_name: 'Mentor Two',
      system_role: 'MENTOR',
      status: 'ACTIVE',
      email_verified_at: new Date(),
    },
  ];

  const users = [];
  for (const u of usersData) {
    const user = await prisma.users.upsert({
      where: { email: u.email },
      update: {},
      create: {
        ...u,
        password_hash: passwordHash,
        last_login_at: new Date(),
      },
    });
    users.push(user);
    console.log(`  ✓ User: ${user.email} (${user.system_role})`);
  }

  const [admin1, admin2, team1, mentor1, mentor2] = users;

  // ─────────────────────────────────────────────
  // 2. USER PROFILES (5)
  // ─────────────────────────────────────────────
  const profilesData = [
    { user_id: admin1.id, job_title: 'System Administrator', division: 'IT', bio: 'Platform admin', phone: '+628111111111', timezone: 'Asia/Jakarta' },
    { user_id: admin2.id, job_title: 'Content Admin', division: 'Learning', bio: 'Manages content', phone: '+628122222222', timezone: 'Asia/Jakarta' },
    { user_id: team1.id, job_title: 'Learning Specialist', division: 'L&D', bio: 'Team member', phone: '+628133333333', timezone: 'Asia/Jakarta' },
    { user_id: mentor1.id, job_title: 'Senior Mentor', division: 'Engineering', bio: 'Experienced mentor', phone: '+628144444444', timezone: 'Asia/Jakarta' },
    { user_id: mentor2.id, job_title: 'Lead Mentor', division: 'Product', bio: 'Product mentor', phone: '+628155555555', timezone: 'Asia/Jakarta' },
  ];

  for (const p of profilesData) {
    await prisma.userProfiles.upsert({
      where: { user_id: p.user_id },
      update: {},
      create: p,
    });
  }
  console.log('  ✓ UserProfiles: 5');

  // ─────────────────────────────────────────────
  // 3. ATTRIBUTE CATEGORIES (5)
  // ─────────────────────────────────────────────
  const categoriesData = [
    { name: 'Technical Skills', slug: 'technical-skills', description: 'Hard technical competencies', sort_order: 1 },
    { name: 'Soft Skills', slug: 'soft-skills', description: 'Interpersonal and communication', sort_order: 2 },
    { name: 'Leadership', slug: 'leadership', description: 'Leadership and management', sort_order: 3 },
    { name: 'Domain Knowledge', slug: 'domain-knowledge', description: 'Business domain expertise', sort_order: 4 },
    { name: 'Tools & Platforms', slug: 'tools-platforms', description: 'Tools and technology platforms', sort_order: 5 },
  ];

  const categories = [];
  for (const c of categoriesData) {
    const cat = await prisma.attributeCategories.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
    categories.push(cat);
  }
  console.log('  ✓ AttributeCategories: 5');

  // ─────────────────────────────────────────────
  // 4. ATTRIBUTES (5)
  // ─────────────────────────────────────────────
  const attributesData = [
    { category_id: categories[0].id, code: 'TECH-JS', name: 'JavaScript Proficiency', description: 'Ability to write modern JS/TS', is_active: true, validity_months: 24, created_by: admin1.id },
    { category_id: categories[0].id, code: 'TECH-SQL', name: 'SQL & Database', description: 'Query and design relational DBs', is_active: true, validity_months: 24, created_by: admin1.id },
    { category_id: categories[1].id, code: 'SOFT-COM', name: 'Communication', description: 'Clear written and verbal communication', is_active: true, validity_months: 18, created_by: admin1.id },
    { category_id: categories[2].id, code: 'LEAD-TEAM', name: 'Team Leadership', description: 'Lead and motivate a team', is_active: true, validity_months: 24, created_by: admin2.id },
    { category_id: categories[4].id, code: 'TOOL-GIT', name: 'Git & Version Control', description: 'Effective use of Git workflows', is_active: true, validity_months: 12, created_by: admin2.id },
  ];

  const attributes = [];
  for (const a of attributesData) {
    const attr = await prisma.attributes.upsert({
      where: { code: a.code },
      update: {},
      create: a,
    });
    attributes.push(attr);
  }
  console.log('  ✓ Attributes: 5');

  // ─────────────────────────────────────────────
  // 5. ATTRIBUTE LEVELS (5) — one per attribute, level 1
  // ─────────────────────────────────────────────
  const levelsData = [
    { attribute_id: attributes[0].id, level_number: 1, level_type: 'FOUNDATION', title: 'JS Fundamentals', description: 'Variables, functions, async basics', miller_stage: 'KNOWS', pass_score: 70, max_retry: 3, question_count: 10 },
    { attribute_id: attributes[1].id, level_number: 1, level_type: 'FOUNDATION', title: 'SQL Basics', description: 'SELECT, JOIN, aggregation', miller_stage: 'KNOWS', pass_score: 70, max_retry: 3, question_count: 10 },
    { attribute_id: attributes[2].id, level_number: 1, level_type: 'FOUNDATION', title: 'Communication Basics', description: 'Clarity, active listening', miller_stage: 'KNOWS_HOW', pass_score: 65, max_retry: 3, question_count: 8 },
    { attribute_id: attributes[3].id, level_number: 1, level_type: 'FOUNDATION', title: 'Team Lead Fundamentals', description: 'Delegation and feedback', miller_stage: 'SHOWS_HOW', pass_score: 75, max_retry: 2, question_count: 6 },
    { attribute_id: attributes[4].id, level_number: 1, level_type: 'FOUNDATION', title: 'Git Basics', description: 'Commit, branch, merge, PR', miller_stage: 'KNOWS', pass_score: 70, max_retry: 3, question_count: 8 },
  ];

  const levels = [];
  for (const l of levelsData) {
    const level = await prisma.attributeLevels.create({ data: l });
    levels.push(level);
  }
  console.log('  ✓ AttributeLevels: 5');

  // ─────────────────────────────────────────────
  // 6. LEVEL INDICATORS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.levelIndicators.create({
      data: {
        level_id: levels[i].id,
        description: `Indicator ${i + 1} for ${levels[i].title}`,
        sort_order: i + 1,
      },
    });
  }
  console.log('  ✓ LevelIndicators: 5');

  // ─────────────────────────────────────────────
  // 7. KNOWLEDGE SOURCES (5)
  // ─────────────────────────────────────────────
  const sourcesData = [
    { attribute_id: attributes[0].id, level_id: levels[0].id, title: 'MDN JavaScript Guide', source_type: 'URL', origin: 'EXTERNAL', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide', language: 'en', status: 'ACTIVE', ingestion_status: 'READY', verified_at: new Date(), verified_by: admin1.id, uploaded_by: admin1.id },
    { attribute_id: attributes[1].id, level_id: levels[1].id, title: 'PostgreSQL Tutorial', source_type: 'URL', origin: 'EXTERNAL', url: 'https://www.postgresql.org/docs/', language: 'en', status: 'ACTIVE', ingestion_status: 'READY', verified_at: new Date(), verified_by: admin1.id, uploaded_by: admin1.id },
    { attribute_id: attributes[2].id, level_id: levels[2].id, title: 'Effective Communication Handbook', source_type: 'FILE', origin: 'INTERNAL', file_key: 'sources/comm-handbook.pdf', file_mime: 'application/pdf', language: 'en', status: 'ACTIVE', ingestion_status: 'READY', verified_at: new Date(), verified_by: admin2.id, uploaded_by: admin2.id },
    { attribute_id: attributes[3].id, level_id: levels[3].id, title: 'Leadership Principles', source_type: 'URL', origin: 'EXTERNAL', url: 'https://example.com/leadership', language: 'en', status: 'PENDING', ingestion_status: 'PENDING', uploaded_by: admin2.id },
    { attribute_id: attributes[4].id, level_id: levels[4].id, title: 'Pro Git Book', source_type: 'URL', origin: 'EXTERNAL', url: 'https://git-scm.com/book/en/v2', language: 'en', status: 'ACTIVE', ingestion_status: 'READY', verified_at: new Date(), verified_by: admin1.id, uploaded_by: admin1.id },
  ];

  const sources = [];
  for (const s of sourcesData) {
    const src = await prisma.knowledgeSources.create({ data: s });
    sources.push(src);
  }
  console.log('  ✓ KnowledgeSources: 5');

  // ─────────────────────────────────────────────
  // 8. KNOWLEDGE CHUNKS (5)
  // ─────────────────────────────────────────────
  const chunksData = [
    { source_id: sources[0].id, attribute_id: attributes[0].id, level_id: levels[0].id, chunk_index: 0, content: 'JavaScript is a multi-paradigm language supporting event-driven, functional, and imperative styles.', token_count: 18, embedding_model: 'text-embedding-3-small' },
    { source_id: sources[1].id, attribute_id: attributes[1].id, level_id: levels[1].id, chunk_index: 0, content: 'SQL is the standard language for relational database management systems.', token_count: 12, embedding_model: 'text-embedding-3-small' },
    { source_id: sources[2].id, attribute_id: attributes[2].id, level_id: levels[2].id, chunk_index: 0, content: 'Active listening involves fully concentrating, understanding, responding, and remembering what is said.', token_count: 15, embedding_model: 'text-embedding-3-small' },
    { source_id: sources[3].id, attribute_id: attributes[3].id, level_id: levels[3].id, chunk_index: 0, content: 'Effective leaders set clear expectations and provide regular constructive feedback.', token_count: 12, embedding_model: 'text-embedding-3-small' },
    { source_id: sources[4].id, attribute_id: attributes[4].id, level_id: levels[4].id, chunk_index: 0, content: 'Git is a distributed version control system designed to handle everything from small to very large projects.', token_count: 18, embedding_model: 'text-embedding-3-small' },
  ];

  const chunks = [];
  for (const c of chunksData) {
    const chunk = await prisma.knowledgeChunks.create({ data: c });
    chunks.push(chunk);
  }
  console.log('  ✓ KnowledgeChunks: 5');

  // ─────────────────────────────────────────────
  // 9. AI GENERATION RUNS (5)
  // ─────────────────────────────────────────────
  const genRunsData = [
    { purpose: 'COURSE_MATERIAL', requested_by: admin1.id, attribute_id: attributes[0].id, level_id: levels[0].id, provider: 'openai', model: 'gpt-4o', prompt_version: 'v1.0', status: 'COMPLETED', input_tokens: 1200, output_tokens: 800, latency_ms: 3500 },
    { purpose: 'RUBRIC', requested_by: admin1.id, attribute_id: attributes[1].id, level_id: levels[1].id, provider: 'openai', model: 'gpt-4o', prompt_version: 'v1.0', status: 'COMPLETED', input_tokens: 900, output_tokens: 600, latency_ms: 2800 },
    { purpose: 'QUESTION', requested_by: admin2.id, attribute_id: attributes[2].id, level_id: levels[2].id, provider: 'openai', model: 'gpt-4o-mini', prompt_version: 'v1.1', status: 'COMPLETED', input_tokens: 700, output_tokens: 450, latency_ms: 2100 },
    { purpose: 'COURSE_MATERIAL', requested_by: admin2.id, attribute_id: attributes[3].id, level_id: levels[3].id, provider: 'anthropic', model: 'claude-3-5-sonnet', prompt_version: 'v1.0', status: 'FAILED', error_message: 'Rate limit exceeded', input_tokens: 500, output_tokens: 0, latency_ms: 1200 },
    { purpose: 'QUESTION', requested_by: admin1.id, attribute_id: attributes[4].id, level_id: levels[4].id, provider: 'openai', model: 'gpt-4o', prompt_version: 'v1.0', status: 'COMPLETED', input_tokens: 850, output_tokens: 520, latency_ms: 2400 },
  ];

  const genRuns = [];
  for (const r of genRunsData) {
    const run = await prisma.aiGenerationRuns.create({ data: r });
    genRuns.push(run);
  }
  console.log('  ✓ AiGenerationRuns: 5');

  // ─────────────────────────────────────────────
  // 10. AI GENERATION RUN CHUNKS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.aiGenerationRunChunks.create({
      data: {
        run_id: genRuns[i].id,
        chunk_id: chunks[i].id,
        similarity: 0.85 + i * 0.02,
        rank: i + 1,
      },
    });
  }
  console.log('  ✓ AiGenerationRunChunks: 5');

  // ─────────────────────────────────────────────
  // 11. COURSE MATERIALS (5)
  // ─────────────────────────────────────────────
  const materialsData = [
    { level_id: levels[0].id, title: 'JavaScript Fundamentals Module', summary_md: '## Overview\nIntro to JS variables, functions, and async.', status: 'APPROVED', origin: 'AI_GENERATED', version: 1, generation_run_id: genRuns[0].id, approved_by: admin1.id, approved_at: new Date(), created_by: admin1.id },
    { level_id: levels[1].id, title: 'SQL Basics Module', summary_md: '## Overview\nSELECT, JOIN, GROUP BY essentials.', status: 'APPROVED', origin: 'AI_GENERATED', version: 1, generation_run_id: genRuns[1].id, approved_by: admin1.id, approved_at: new Date(), created_by: admin1.id },
    { level_id: levels[2].id, title: 'Communication Essentials', summary_md: '## Overview\nActive listening and clear messaging.', status: 'DRAFT', origin: 'MANUAL', version: 1, created_by: admin2.id },
    { level_id: levels[3].id, title: 'Team Leadership Intro', summary_md: '## Overview\nDelegation, feedback, and motivation.', status: 'PENDING_REVIEW', origin: 'AI_GENERATED', version: 1, generation_run_id: genRuns[3].id, created_by: admin2.id },
    { level_id: levels[4].id, title: 'Git Workflow Guide', summary_md: '## Overview\nBranching, commits, and pull requests.', status: 'APPROVED', origin: 'AI_GENERATED', version: 1, generation_run_id: genRuns[4].id, approved_by: admin1.id, approved_at: new Date(), created_by: admin1.id },
  ];

  const materials = [];
  for (const m of materialsData) {
    const mat = await prisma.courseMaterials.create({ data: m });
    materials.push(mat);
  }
  console.log('  ✓ CourseMaterials: 5');

  // ─────────────────────────────────────────────
  // 12. COURSE MATERIAL SOURCES (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.courseMaterialSources.create({
      data: {
        material_id: materials[i].id,
        source_id: sources[i].id,
        chunk_id: chunks[i].id,
        citation_note: `Cited from ${sources[i].title}`,
      },
    });
  }
  console.log('  ✓ CourseMaterialSources: 5');

  // ─────────────────────────────────────────────
  // 13. RUBRICS (5)
  // ─────────────────────────────────────────────
  const rubricsData = [
    { attribute_id: attributes[0].id, level_id: levels[0].id, rubric_type: 'LEVEL_ASSESSMENT', name: 'JS Level 1 Rubric', version: 1, status: 'APPROVED', origin: 'AI_GENERATED', generation_run_id: genRuns[0].id, scale_max: 100, approved_by: admin1.id, approved_at: new Date(), created_by: admin1.id },
    { attribute_id: attributes[1].id, level_id: levels[1].id, rubric_type: 'LEVEL_ASSESSMENT', name: 'SQL Level 1 Rubric', version: 1, status: 'APPROVED', origin: 'AI_GENERATED', generation_run_id: genRuns[1].id, scale_max: 100, approved_by: admin1.id, approved_at: new Date(), created_by: admin1.id },
    { attribute_id: attributes[2].id, level_id: levels[2].id, rubric_type: 'LEVEL_ASSESSMENT', name: 'Communication Rubric', version: 1, status: 'APPROVED', origin: 'MANUAL', scale_max: 100, approved_by: admin2.id, approved_at: new Date(), created_by: admin2.id },
    { attribute_id: attributes[3].id, level_id: levels[3].id, rubric_type: 'INTERVIEW', name: 'Leadership Interview Rubric', version: 1, status: 'APPROVED', origin: 'MANUAL', scale_max: 100, approved_by: admin2.id, approved_at: new Date(), created_by: admin2.id },
    { attribute_id: attributes[4].id, level_id: levels[4].id, rubric_type: 'LEVEL_ASSESSMENT', name: 'Git Level 1 Rubric', version: 1, status: 'DRAFT', origin: 'AI_GENERATED', generation_run_id: genRuns[4].id, scale_max: 100, created_by: admin1.id },
  ];

  const rubrics = [];
  for (const r of rubricsData) {
    const rub = await prisma.rubrics.create({ data: r });
    rubrics.push(rub);
  }
  console.log('  ✓ Rubrics: 5');

  // ─────────────────────────────────────────────
  // 14. RUBRIC CRITERIA (5)
  // ─────────────────────────────────────────────
  const criteriaData = [
    { rubric_id: rubrics[0].id, name: 'Correctness', description: 'Code produces expected output', weight: 0.4, sort_order: 1 },
    { rubric_id: rubrics[1].id, name: 'Query Efficiency', description: 'Uses appropriate indexes and joins', weight: 0.35, sort_order: 1 },
    { rubric_id: rubrics[2].id, name: 'Clarity', description: 'Message is clear and concise', weight: 0.5, sort_order: 1 },
    { rubric_id: rubrics[3].id, name: 'Delegation Skill', description: 'Assigns tasks effectively', weight: 0.3, sort_order: 1 },
    { rubric_id: rubrics[4].id, name: 'Commit Quality', description: 'Meaningful commit messages and atomic commits', weight: 0.4, sort_order: 1 },
  ];

  const criteria = [];
  for (const c of criteriaData) {
    const crit = await prisma.rubricCriteria.create({ data: c });
    criteria.push(crit);
  }
  console.log('  ✓ RubricCriteria: 5');

  // ─────────────────────────────────────────────
  // 15. RUBRIC DESCRIPTORS (5)
  // ─────────────────────────────────────────────
  const descriptorsData = [
    { criterion_id: criteria[0].id, score: 4, label: 'Excellent', descriptor: 'Fully correct with edge cases handled' },
    { criterion_id: criteria[1].id, score: 3, label: 'Good', descriptor: 'Correct query with minor inefficiencies' },
    { criterion_id: criteria[2].id, score: 4, label: 'Excellent', descriptor: 'Crystal clear, no ambiguity' },
    { criterion_id: criteria[3].id, score: 2, label: 'Fair', descriptor: 'Partial delegation with unclear ownership' },
    { criterion_id: criteria[4].id, score: 3, label: 'Good', descriptor: 'Clear messages, mostly atomic' },
  ];

  const descriptors = [];
  for (const d of descriptorsData) {
    const desc = await prisma.rubricDescriptors.create({ data: d });
    descriptors.push(desc);
  }
  console.log('  ✓ RubricDescriptors: 5');

  // ─────────────────────────────────────────────
  // 16. SYSTEM RULES (5)
  // ─────────────────────────────────────────────
  const rulesData = [
    { key: 'max_retry_per_level', value: { value: 3 }, value_type: 'NUMBER', description: 'Maximum retry attempts per level', updated_by: admin1.id },
    { key: 'pass_score_default', value: { value: 70 }, value_type: 'NUMBER', description: 'Default pass score percentage', updated_by: admin1.id },
    { key: 'mentor_request_expiry_hours', value: { value: 72 }, value_type: 'NUMBER', description: 'Hours before mentor request expires', updated_by: admin1.id },
    { key: 'certificate_validity_months', value: { value: 24 }, value_type: 'NUMBER', description: 'Default certificate validity in months', updated_by: admin2.id },
    { key: 'ai_grading_enabled', value: { value: true }, value_type: 'BOOLEAN', description: 'Enable AI-assisted grading', updated_by: admin1.id },
    { key: 'max_active_goals', value: 2, value_type: 'number', description: 'Maximum active goals per member', updated_by: admin1.id },
    { key: 'interview_cooldown_days', value: 7, value_type: 'number', description: 'Cooldown after an unsuccessful interview (7-14 days)', updated_by: admin1.id },
    { key: 'interview_retry_limit', value: 3, value_type: 'number', description: 'Maximum interview resubmissions per goal', updated_by: admin1.id },
    { key: 'max_active_mentees_per_mentor', value: 5, value_type: 'number', description: 'Maximum active mentees per mentor', updated_by: admin1.id },
    { key: 'attribute_validity_months', value: 12, value_type: 'number', description: 'Default attribute validity period (12-18 months)', updated_by: admin1.id },
  ];

  for (const r of rulesData) {
    await prisma.systemRules.upsert({
      where: { key: r.key },
      update: {},
      create: r,
    });
  }
  console.log('  ✓ SystemRules: 5');

  // ─────────────────────────────────────────────
  // 17. QUESTIONS (5)
  // ─────────────────────────────────────────────
  const questionsData = [
    { attribute_id: attributes[0].id, level_id: levels[0].id, purpose: 'LEVEL_ASSESSMENT', question_type: 'MULTIPLE_CHOICE', stem: 'What is the output of `typeof null` in JavaScript?', context_md: null, difficulty: 'EASY', rubric_id: rubrics[0].id, origin: 'AI_GENERATED', status: 'APPROVED', generation_run_id: genRuns[0].id, created_by: admin1.id },
    { attribute_id: attributes[1].id, level_id: levels[1].id, purpose: 'LEVEL_ASSESSMENT', question_type: 'MULTIPLE_CHOICE', stem: 'Which SQL clause filters rows before aggregation?', context_md: null, difficulty: 'MEDIUM', rubric_id: rubrics[1].id, origin: 'AI_GENERATED', status: 'APPROVED', generation_run_id: genRuns[1].id, created_by: admin1.id },
    { attribute_id: attributes[2].id, level_id: levels[2].id, purpose: 'PRETEST', question_type: 'LIKERT', stem: 'I feel confident explaining complex ideas simply.', context_md: null, difficulty: 'EASY', origin: 'MANUAL', status: 'APPROVED', created_by: admin2.id },
    { attribute_id: attributes[3].id, level_id: levels[3].id, purpose: 'LEVEL_ASSESSMENT', question_type: 'OPEN_ENDED', stem: 'Describe how you would handle a team member missing deadlines repeatedly.', context_md: 'Scenario-based leadership question', difficulty: 'HARD', rubric_id: rubrics[3].id, origin: 'MANUAL', status: 'APPROVED', created_by: admin2.id },
    { attribute_id: attributes[4].id, level_id: levels[4].id, purpose: 'LEVEL_ASSESSMENT', question_type: 'MULTIPLE_CHOICE', stem: 'What does `git rebase` do compared to `git merge`?', context_md: null, difficulty: 'MEDIUM', rubric_id: rubrics[4].id, origin: 'AI_GENERATED', status: 'DRAFT', generation_run_id: genRuns[4].id, created_by: admin1.id },
  ];

  const questions = [];
  for (const q of questionsData) {
    const question = await prisma.questions.create({ data: q });
    questions.push(question);
  }
  console.log('  ✓ Questions: 5');

  // ─────────────────────────────────────────────
  // 18. QUESTION OPTIONS (5) — for MC questions
  // ─────────────────────────────────────────────
  const optionsData = [
    { question_id: questions[0].id, label: 'A', option_text: 'object', is_correct: true, score_value: 1, rationale: 'Historical bug; typeof null === "object"', sort_order: 1 },
    { question_id: questions[0].id, label: 'B', option_text: 'null', is_correct: false, score_value: 0, rationale: 'Common misconception', sort_order: 2 },
    { question_id: questions[1].id, label: 'A', option_text: 'WHERE', is_correct: true, score_value: 1, rationale: 'WHERE filters before GROUP BY', sort_order: 1 },
    { question_id: questions[1].id, label: 'B', option_text: 'HAVING', is_correct: false, score_value: 0, rationale: 'HAVING filters after aggregation', sort_order: 2 },
    { question_id: questions[4].id, label: 'A', option_text: 'Rebase rewrites history; merge creates a merge commit', is_correct: true, score_value: 1, rationale: 'Correct distinction', sort_order: 1 },
  ];

  const options = [];
  for (const o of optionsData) {
    const opt = await prisma.questionOptions.create({ data: o });
    options.push(opt);
  }
  console.log('  ✓ QuestionOptions: 5');

  // ─────────────────────────────────────────────
  // 19. QUESTION CHUNKS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.questionChunks.create({
      data: {
        question_id: questions[i].id,
        chunk_id: chunks[i].id,
      },
    });
  }
  console.log('  ✓ QuestionChunks: 5');

  // ─────────────────────────────────────────────
  // 20. PRETEST SESSIONS (5)
  // ─────────────────────────────────────────────
  const pretestSessions = [];
  for (let i = 0; i < 5; i++) {
    const session = await prisma.pretestSessions.create({
      data: {
        user_id: users[i].id,
        status: i < 3 ? 'SUBMITTED' : 'IN_PROGRESS',
        started_at: new Date(Date.now() - 3600_000 * (i + 1)),
        submitted_at: i < 3 ? new Date(Date.now() - 1800_000 * (i + 1)) : null,
      },
    });
    pretestSessions.push(session);
  }
  console.log('  ✓ PretestSessions: 5');

  // ─────────────────────────────────────────────
  // 21. PRETEST ANSWERS (5)
  // ─────────────────────────────────────────────
  const pretestAnswers = [];
  for (let i = 0; i < 5; i++) {
    const ans = await prisma.pretestAnswers.create({
      data: {
        session_id: pretestSessions[i].id,
        question_id: questions[i % 5].id,
        option_id: i < 3 ? options[i % options.length].id : null,
        likert_value: questions[i % 5].question_type === 'LIKERT' ? 4 : null,
        answer_text: questions[i % 5].question_type === 'OPEN_ENDED' ? 'I would schedule a 1:1 and set clear expectations.' : null,
        score: i < 3 ? 1 : null,
        answered_at: new Date(),
      },
    });
    pretestAnswers.push(ans);
  }
  console.log('  ✓ PretestAnswers: 5');

  // ─────────────────────────────────────────────
  // 22. PRETEST RESULTS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.pretestResults.create({
      data: {
        session_id: pretestSessions[i].id,
        attribute_id: attributes[i].id,
        self_score: 3.5 + i * 0.2,
        sjt_score: 70 + i * 5,
        gap_score: 15 - i * 2,
        strength_label: i % 2 === 0 ? 'STRENGTH' : 'DEVELOPMENT',
        recommendation_rank: i + 1,
      },
    });
  }
  console.log('  ✓ PretestResults: 5');

  // ─────────────────────────────────────────────
  // 23. GOALS (5)
  // ─────────────────────────────────────────────
  const goalsData = [
    { user_id: team1.id, attribute_id: attributes[0].id, status: 'IN_PROGRESS', started_at: new Date(Date.now() - 7 * 86400_000) },
    { user_id: team1.id, attribute_id: attributes[1].id, status: 'IN_PROGRESS', started_at: new Date(Date.now() - 5 * 86400_000) },
    { user_id: mentor1.id, attribute_id: attributes[2].id, status: 'COMPLETED', started_at: new Date(Date.now() - 30 * 86400_000), completed_at: new Date(Date.now() - 2 * 86400_000) },
    { user_id: mentor2.id, attribute_id: attributes[3].id, status: 'IN_PROGRESS', started_at: new Date(Date.now() - 10 * 86400_000) },
    { user_id: team1.id, attribute_id: attributes[4].id, status: 'ABANDONED', started_at: new Date(Date.now() - 20 * 86400_000), abandoned_at: new Date(Date.now() - 15 * 86400_000) },
  ];

  const goals = [];
  for (const g of goalsData) {
    const goal = await prisma.goals.create({ data: g });
    goals.push(goal);
  }
  console.log('  ✓ Goals: 5');

  // ─────────────────────────────────────────────
  // 24. GOAL LEVEL PROGRESS (5)
  // ─────────────────────────────────────────────
  const glpData = [
    { goal_id: goals[0].id, level_id: levels[0].id, status: 'IN_PROGRESS', interview_phase: 'NOT_STARTED', attempts_used: 1, interview_rounds_used: 0, best_score: 65, unlocked_at: new Date() },
    { goal_id: goals[1].id, level_id: levels[1].id, status: 'PASSED', interview_phase: 'COMPLETED', attempts_used: 2, interview_rounds_used: 1, best_score: 85, unlocked_at: new Date(Date.now() - 3 * 86400_000), passed_at: new Date() },
    { goal_id: goals[2].id, level_id: levels[2].id, status: 'PASSED', interview_phase: 'COMPLETED', attempts_used: 1, interview_rounds_used: 1, best_score: 90, unlocked_at: new Date(Date.now() - 20 * 86400_000), passed_at: new Date(Date.now() - 5 * 86400_000) },
    { goal_id: goals[3].id, level_id: levels[3].id, status: 'LOCKED', interview_phase: 'NOT_STARTED', attempts_used: 0, interview_rounds_used: 0 },
    { goal_id: goals[4].id, level_id: levels[4].id, status: 'FAILED', interview_phase: 'NOT_STARTED', attempts_used: 3, interview_rounds_used: 0, best_score: 55, cooldown_until: new Date(Date.now() + 7 * 86400_000) },
  ];

  const glps = [];
  for (const g of glpData) {
    const glp = await prisma.goalLevelProgress.create({ data: g });
    glps.push(glp);
  }
  console.log('  ✓ GoalLevelProgress: 5');

  // ─────────────────────────────────────────────
  // 25. MATERIAL PROGRESS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.materialProgress.create({
      data: {
        user_id: users[i].id,
        goal_id: goals[i].id,
        material_id: materials[i].id,
        completed_at: i < 3 ? new Date() : null,
      },
    });
  }
  console.log('  ✓ MaterialProgress: 5');

  // ─────────────────────────────────────────────
  // 26. MATERIAL REPORTS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.materialReports.create({
      data: {
        reporter_id: users[i].id,
        material_id: materials[i].id,
        source_id: sources[i].id,
        reason: ['Outdated content', 'Broken link', 'Inaccurate information', 'Typos', 'Missing context'][i],
        status: i < 2 ? 'RESOLVED' : 'OPEN',
        resolved_by: i < 2 ? admin1.id : null,
        resolution_note: i < 2 ? 'Fixed and republished' : null,
        resolved_at: i < 2 ? new Date() : null,
      },
    });
  }
  console.log('  ✓ MaterialReports: 5');

  // ─────────────────────────────────────────────
  // 27. LEVEL ATTEMPTS (5)
  // ─────────────────────────────────────────────
  const attemptsData = [
    { goal_level_progress_id: glps[0].id, user_id: team1.id, level_id: levels[0].id, attempt_number: 1, status: 'GRADED', rubric_id: rubrics[0].id, total_score: 65, max_score: 100, score_percent: 65, passed: false, is_uncertain: false, feedback_summary: 'Need more practice on async', started_at: new Date(Date.now() - 2 * 86400_000), submitted_at: new Date(Date.now() - 2 * 86400_000 + 3600_000), graded_at: new Date(Date.now() - 2 * 86400_000 + 7200_000), generation_run_id: genRuns[0].id },
    { goal_level_progress_id: glps[1].id, user_id: team1.id, level_id: levels[1].id, attempt_number: 2, status: 'GRADED', rubric_id: rubrics[1].id, total_score: 85, max_score: 100, score_percent: 85, passed: true, is_uncertain: false, feedback_summary: 'Strong SQL skills', started_at: new Date(Date.now() - 1 * 86400_000), submitted_at: new Date(Date.now() - 1 * 86400_000 + 3600_000), graded_at: new Date(), generation_run_id: genRuns[1].id },
    { goal_level_progress_id: glps[2].id, user_id: mentor1.id, level_id: levels[2].id, attempt_number: 1, status: 'GRADED', rubric_id: rubrics[2].id, total_score: 90, max_score: 100, score_percent: 90, passed: true, is_uncertain: false, feedback_summary: 'Excellent communication', started_at: new Date(Date.now() - 10 * 86400_000), submitted_at: new Date(Date.now() - 10 * 86400_000 + 3600_000), graded_at: new Date(Date.now() - 9 * 86400_000) },
    { goal_level_progress_id: glps[3].id, user_id: mentor2.id, level_id: levels[3].id, attempt_number: 1, status: 'IN_PROGRESS', rubric_id: rubrics[3].id, started_at: new Date() },
    { goal_level_progress_id: glps[4].id, user_id: team1.id, level_id: levels[4].id, attempt_number: 3, status: 'GRADED', rubric_id: rubrics[4].id, total_score: 55, max_score: 100, score_percent: 55, passed: false, is_uncertain: true, feedback_summary: 'Review branching strategies', started_at: new Date(Date.now() - 5 * 86400_000), submitted_at: new Date(Date.now() - 5 * 86400_000 + 3600_000), graded_at: new Date(Date.now() - 4 * 86400_000), generation_run_id: genRuns[4].id },
  ];

  const attempts = [];
  for (const a of attemptsData) {
    const att = await prisma.levelAttempts.create({ data: a });
    attempts.push(att);
  }
  console.log('  ✓ LevelAttempts: 5');

  // ─────────────────────────────────────────────
  // 28. ATTEMPT ANSWERS (5)
  // ─────────────────────────────────────────────
  const attemptAnswers = [];
  for (let i = 0; i < 5; i++) {
    const aa = await prisma.attemptAnswers.create({
      data: {
        attempt_id: attempts[i].id,
        question_id: questions[i].id,
        selected_option_id: i < 3 ? options[i % options.length].id : null,
        answer_text: i >= 3 ? 'Sample open answer for testing.' : null,
        auto_score: i < 3 ? 1 : null,
        ai_score: i < 3 ? 0.9 : 0.7,
        final_score: i < 3 ? 1 : 0.7,
        is_correct: i < 3,
        feedback: i < 3 ? 'Correct' : 'Needs improvement',
        answered_at: new Date(),
      },
    });
    attemptAnswers.push(aa);
  }
  console.log('  ✓ AttemptAnswers: 5');

  // ─────────────────────────────────────────────
  // 29. AI GRADING RESULTS (5)
  // ─────────────────────────────────────────────
  const gradingResults = [];
  for (let i = 0; i < 5; i++) {
    const gr = await prisma.aiGradingResults.create({
      data: {
        attempt_answer_id: attemptAnswers[i].id,
        rubric_id: rubrics[i].id,
        run_index: 1,
        ai_provider: 'openai',
        model: 'gpt-4o',
        prompt_version: 'v1.0',
        total_score: 70 + i * 5,
        confidence: 0.8 + i * 0.03,
        is_uncertain: i === 4,
        reasoning: `Automated grading reasoning for attempt ${i + 1}`,
        latency_ms: 1500 + i * 200,
      },
    });
    gradingResults.push(gr);
  }
  console.log('  ✓ AiGradingResults: 5');

  // ─────────────────────────────────────────────
  // 30. AI GRADING CRITERION SCORES (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.aiGradingCriterionScores.create({
      data: {
        grading_result_id: gradingResults[i].id,
        criterion_id: criteria[i].id,
        score: 3 + (i % 2),
        matched_descriptor_id: descriptors[i].id,
        evidence: `Evidence snippet ${i + 1}`,
      },
    });
  }
  console.log('  ✓ AiGradingCriterionScores: 5');

  // ─────────────────────────────────────────────
  // 31. AI CONSISTENCY CHECKS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.aiConsistencyChecks.create({
      data: {
        attempt_answer_id: attemptAnswers[i].id,
        rubric_id: rubrics[i].id,
        runs: 3,
        scores: [70 + i, 72 + i, 68 + i],
        std_dev: 1.5 + i * 0.2,
        is_consistent: i < 4,
        triggered_by: admin1.id,
      },
    });
  }
  console.log('  ✓ AiConsistencyChecks: 5');

  // ─────────────────────────────────────────────
  // 32. MENTOR REQUESTS (5)
  // ─────────────────────────────────────────────
  const mentorRequestsData = [
    { goal_id: goals[0].id, goal_level_progress_id: glps[0].id, attribute_id: attributes[0].id, mentee_id: team1.id, mentor_id: mentor1.id, round_number: 1, status: 'ACCEPTED', message: 'Please mentor me on JS fundamentals', responded_at: new Date() },
    { goal_id: goals[1].id, goal_level_progress_id: glps[1].id, attribute_id: attributes[1].id, mentee_id: team1.id, mentor_id: mentor2.id, round_number: 1, status: 'PENDING', message: 'Need guidance on SQL advanced topics', expires_at: new Date(Date.now() + 3 * 86400_000) },
    { goal_id: goals[2].id, goal_level_progress_id: glps[2].id, attribute_id: attributes[2].id, mentee_id: mentor1.id, mentor_id: mentor2.id, round_number: 1, status: 'COMPLETED', message: 'Communication assessment interview', responded_at: new Date(Date.now() - 5 * 86400_000) },
    { goal_id: goals[3].id, goal_level_progress_id: glps[3].id, attribute_id: attributes[3].id, mentee_id: mentor2.id, mentor_id: mentor1.id, round_number: 1, status: 'REJECTED', message: 'Leadership mentoring request', rejection_reason: 'Schedule conflict', responded_at: new Date() },
    { goal_id: goals[0].id, goal_level_progress_id: glps[0].id, attribute_id: attributes[0].id, mentee_id: team1.id, mentor_id: mentor2.id, round_number: 2, status: 'EXPIRED', message: 'Second round request', expires_at: new Date(Date.now() - 1 * 86400_000) },
  ];

  const mentorRequests = [];
  for (const mr of mentorRequestsData) {
    const req = await prisma.mentorRequests.create({ data: mr });
    mentorRequests.push(req);
  }
  console.log('  ✓ MentorRequests: 5');

  // ─────────────────────────────────────────────
  // 33. INTERVIEWS (5)
  // ─────────────────────────────────────────────
  const interviewsData = [
    { mentor_request_id: mentorRequests[0].id, goal_id: goals[0].id, attribute_id: attributes[0].id, mentee_id: team1.id, mentor_id: mentor1.id, round_number: 1, status: 'SCHEDULED', scheduled_start: new Date(Date.now() + 2 * 86400_000), scheduled_end: new Date(Date.now() + 2 * 86400_000 + 3600_000), location: 'Zoom Room A' },
    { mentor_request_id: mentorRequests[1].id, goal_id: goals[1].id, attribute_id: attributes[1].id, mentee_id: team1.id, mentor_id: mentor2.id, round_number: 1, status: 'PENDING_SLOT', location: 'TBD' },
    { mentor_request_id: mentorRequests[2].id, goal_id: goals[2].id, attribute_id: attributes[2].id, mentee_id: mentor1.id, mentor_id: mentor2.id, round_number: 1, status: 'COMPLETED', scheduled_start: new Date(Date.now() - 7 * 86400_000), scheduled_end: new Date(Date.now() - 7 * 86400_000 + 3600_000), location: 'Office Meeting Room 3', completed_at: new Date(Date.now() - 7 * 86400_000 + 3600_000) },
    { mentor_request_id: mentorRequests[3].id, goal_id: goals[3].id, attribute_id: attributes[3].id, mentee_id: mentor2.id, mentor_id: mentor1.id, round_number: 1, status: 'CANCELLED', location: 'N/A' },
    { mentor_request_id: mentorRequests[4].id, goal_id: goals[0].id, attribute_id: attributes[0].id, mentee_id: team1.id, mentor_id: mentor2.id, round_number: 2, status: 'NO_SHOW', scheduled_start: new Date(Date.now() - 3 * 86400_000), scheduled_end: new Date(Date.now() - 3 * 86400_000 + 3600_000), location: 'Google Meet' },
  ];

  const interviews = [];
  for (const iv of interviewsData) {
    const interview = await prisma.interviews.create({ data: iv });
    interviews.push(interview);
  }
  console.log('  ✓ Interviews: 5');

  // ─────────────────────────────────────────────
  // 34. INTERVIEW SLOTS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.interviewSlots.create({
      data: {
        interview_id: interviews[i].id,
        proposed_by: i % 2 === 0 ? interviews[i].mentee_id : interviews[i].mentor_id,
        proposer_role: i % 2 === 0 ? 'MENTEE' : 'MENTOR',
        start_at: new Date(Date.now() + (i + 1) * 86400_000),
        end_at: new Date(Date.now() + (i + 1) * 86400_000 + 3600_000),
        status: ['PROPOSED', 'ACCEPTED', 'REJECTED', 'PROPOSED', 'EXPIRED'][i],
      },
    });
  }
  console.log('  ✓ InterviewSlots: 5');

  // ─────────────────────────────────────────────
  // 35. INTERVIEW EVALUATIONS (5) — one per interview (unique)
  // ─────────────────────────────────────────────
  // Only create for completed / relevant interviews; we create 5 by using all interviews
  const evalsData = [
    { interview_id: interviews[0].id, evaluator_id: mentor1.id, rubric_id: rubrics[0].id, decision: 'PASS', total_score: 78, notes: 'Good foundation, continue practice', improvement_notes: 'Focus on async patterns', submitted_at: null },
    { interview_id: interviews[1].id, evaluator_id: mentor2.id, rubric_id: rubrics[1].id, decision: 'PENDING', total_score: null, notes: null },
    { interview_id: interviews[2].id, evaluator_id: mentor2.id, rubric_id: rubrics[2].id, decision: 'PASS', total_score: 92, notes: 'Excellent communicator', improvement_notes: null, submitted_at: new Date(Date.now() - 6 * 86400_000) },
    { interview_id: interviews[3].id, evaluator_id: mentor1.id, rubric_id: rubrics[3].id, decision: 'CANCELLED', total_score: null },
    { interview_id: interviews[4].id, evaluator_id: mentor2.id, rubric_id: rubrics[0].id, decision: 'NO_SHOW', total_score: null, notes: 'Mentee did not attend', cooldown_until: new Date(Date.now() + 14 * 86400_000) },
  ];

  const evaluations = [];
  for (const e of evalsData) {
    const ev = await prisma.interviewEvaluations.create({ data: e });
    evaluations.push(ev);
  }
  console.log('  ✓ InterviewEvaluations: 5');

  // ─────────────────────────────────────────────
  // 36. INTERVIEW EVALUATION SCORES (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.interviewEvaluationScores.create({
      data: {
        evaluation_id: evaluations[i].id,
        criterion_id: criteria[i].id,
        score: 3 + (i % 2),
        note: `Score note ${i + 1}`,
      },
    });
  }
  console.log('  ✓ InterviewEvaluationScores: 5');

  // ─────────────────────────────────────────────
  // 37. CONFLICT OF INTERESTS (5)
  // ─────────────────────────────────────────────
  const coiData = [
    { user_id: mentor1.id, related_user_id: team1.id, reason: 'Previous direct manager relationship', created_by: admin1.id },
    { user_id: mentor2.id, related_user_id: mentor1.id, reason: 'Family relative', created_by: admin1.id },
    { user_id: team1.id, related_user_id: admin2.id, reason: 'Same project team', created_by: admin2.id, ended_at: new Date() },
    { user_id: mentor1.id, related_user_id: mentor2.id, reason: 'Co-founders of side project', created_by: admin1.id },
    { user_id: admin1.id, related_user_id: team1.id, reason: 'Personal friendship', created_by: admin2.id },
  ];

  for (const c of coiData) {
    await prisma.conflictOfInterests.create({ data: c });
  }
  console.log('  ✓ ConflictOfInterests: 5');

  // ─────────────────────────────────────────────
  // 38. MEMBER ATTRIBUTES (5)
  // ─────────────────────────────────────────────
  const memberAttrsData = [
    { user_id: mentor1.id, attribute_id: attributes[0].id, origin: 'INTERVIEW', goal_id: goals[2].id, interview_evaluation_id: evaluations[2].id, approved_by_mentor_id: mentor2.id, achieved_at: new Date(Date.now() - 5 * 86400_000), valid_from: new Date(Date.now() - 5 * 86400_000), expires_at: new Date(Date.now() + 700 * 86400_000), status: 'ACTIVE', is_accepting_mentees: true, mentor_invitation_status: 'ACCEPTED' },
    { user_id: mentor2.id, attribute_id: attributes[1].id, origin: 'ADMIN_APPOINTMENT', appointed_by_admin_id: admin1.id, appointment_reason: 'Recognized domain expert', achieved_at: new Date(Date.now() - 60 * 86400_000), valid_from: new Date(Date.now() - 60 * 86400_000), expires_at: new Date(Date.now() + 600 * 86400_000), status: 'ACTIVE', is_accepting_mentees: true, mentor_invitation_status: 'ACCEPTED' },
    { user_id: team1.id, attribute_id: attributes[2].id, origin: 'INTERVIEW', goal_id: goals[0].id, approved_by_mentor_id: mentor1.id, achieved_at: new Date(Date.now() - 2 * 86400_000), valid_from: new Date(Date.now() - 2 * 86400_000), expires_at: new Date(Date.now() + 500 * 86400_000), status: 'ACTIVE', is_accepting_mentees: false, mentor_invitation_status: 'NOT_INVITED' },
    { user_id: mentor1.id, attribute_id: attributes[3].id, origin: 'ADMIN_APPOINTMENT', appointed_by_admin_id: admin2.id, appointment_reason: 'Leadership track', achieved_at: new Date(Date.now() - 90 * 86400_000), valid_from: new Date(Date.now() - 90 * 86400_000), expires_at: new Date(Date.now() + 400 * 86400_000), status: 'ACTIVE', is_accepting_mentees: true, mentor_invitation_status: 'ACCEPTED' },
    { user_id: mentor2.id, attribute_id: attributes[4].id, origin: 'INTERVIEW', status: 'EXPIRED', achieved_at: new Date(Date.now() - 400 * 86400_000), valid_from: new Date(Date.now() - 400 * 86400_000), expires_at: new Date(Date.now() - 30 * 86400_000), is_accepting_mentees: false, mentor_invitation_status: 'DECLINED', mentor_status_reason: 'Certificate expired' },
  ];

  const memberAttrs = [];
  for (const ma of memberAttrsData) {
    const m = await prisma.memberAttributes.create({ data: ma });
    memberAttrs.push(m);
  }
  console.log('  ✓ MemberAttributes: 5');

  // ─────────────────────────────────────────────
  // 39. ATTRIBUTE REFRESH REQUESTS (5)
  // ─────────────────────────────────────────────
  const refreshReqsData = [
    { member_attribute_id: memberAttrs[0].id, user_id: mentor1.id, status: 'APPROVED', project_name: 'Platform Migration', project_description: 'Led JS rewrite of legacy modules', role_in_project: 'Tech Lead', project_period: '2025-Q1 to 2025-Q3', previous_expires_at: memberAttrs[0].expires_at, new_expires_at: new Date(Date.now() + 900 * 86400_000), reviewed_by: admin1.id, review_notes: 'Evidence sufficient', submitted_at: new Date(Date.now() - 10 * 86400_000), reviewed_at: new Date(Date.now() - 5 * 86400_000) },
    { member_attribute_id: memberAttrs[1].id, user_id: mentor2.id, status: 'PENDING', project_name: 'Data Warehouse Build', project_description: 'Designed and implemented DW', role_in_project: 'Architect', project_period: '2025-Q2', previous_expires_at: memberAttrs[1].expires_at, submitted_at: new Date() },
    { member_attribute_id: memberAttrs[2].id, user_id: team1.id, status: 'REJECTED', project_name: 'Internal Training', project_description: 'Delivered communication workshops', role_in_project: 'Facilitator', project_period: '2025-Q1', previous_expires_at: memberAttrs[2].expires_at, reviewed_by: admin2.id, review_notes: 'Insufficient impact evidence', submitted_at: new Date(Date.now() - 20 * 86400_000), reviewed_at: new Date(Date.now() - 15 * 86400_000) },
    { member_attribute_id: memberAttrs[3].id, user_id: mentor1.id, status: 'DRAFT', project_name: 'Team Expansion', project_description: 'Built and led new squad', role_in_project: 'Engineering Manager' },
    { member_attribute_id: memberAttrs[4].id, user_id: mentor2.id, status: 'APPROVED', project_name: 'CI/CD Overhaul', project_description: 'Standardized Git workflows org-wide', role_in_project: 'Platform Engineer', project_period: '2024-Q4', previous_expires_at: memberAttrs[4].expires_at, new_expires_at: new Date(Date.now() + 700 * 86400_000), reviewed_by: admin1.id, review_notes: 'Approved after evidence review', submitted_at: new Date(Date.now() - 40 * 86400_000), reviewed_at: new Date(Date.now() - 35 * 86400_000) },
  ];

  const refreshReqs = [];
  for (const rr of refreshReqsData) {
    const r = await prisma.attributeRefreshRequests.create({ data: rr });
    refreshReqs.push(r);
  }
  console.log('  ✓ AttributeRefreshRequests: 5');

  // ─────────────────────────────────────────────
  // 40. ATTRIBUTE REFRESH EVIDENCES (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.attributeRefreshEvidences.create({
      data: {
        refresh_request_id: refreshReqs[i].id,
        evidence_type: ['DOCUMENT', 'URL', 'CERTIFICATE', 'SCREENSHOT', 'OTHER'][i],
        url: i % 2 === 0 ? `https://example.com/evidence/${i + 1}` : null,
        file_key: i % 2 === 1 ? `evidence/file-${i + 1}.pdf` : null,
        file_name: i % 2 === 1 ? `evidence-${i + 1}.pdf` : null,
        file_mime: i % 2 === 1 ? 'application/pdf' : null,
        file_size: i % 2 === 1 ? 1024 * (i + 1) * 100 : null,
      },
    });
  }
  console.log('  ✓ AttributeRefreshEvidences: 5');

  // ─────────────────────────────────────────────
  // 41. CERTIFICATES (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    const certificateNumber = `CERT-2025-${String(i + 1).padStart(5, '0')}`;
    await prisma.certificates.upsert({
      where: { certificate_number: certificateNumber },
      update: {},
      create: {
        member_attribute_id: memberAttrs[i].id,
        user_id: memberAttrs[i].user_id,
        attribute_id: memberAttrs[i].attribute_id,
        certificate_number: certificateNumber,
        verification_code: `VC-${cryptoRandom(12)}`,
        issued_at: memberAttrs[i].achieved_at ?? new Date(),
        valid_until: memberAttrs[i].expires_at,
        file_key: `certificates/cert-${i + 1}.pdf`,
        status: memberAttrs[i].status === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE',
        revoked_reason: null,
      },
    });
  }
  console.log('  ✓ Certificates: 5');

  // ─────────────────────────────────────────────
  // 42. NOTIFICATIONS (5)
  // ─────────────────────────────────────────────
  const notifData = [
    { user_id: team1.id, type: 'MENTOR_REQUEST_ACCEPTED', title: 'Mentor Request Accepted', body: 'Mentor One accepted your request for JS mentoring.' },
    { user_id: mentor1.id, type: 'INTERVIEW_SCHEDULED', title: 'Interview Scheduled', body: 'Your interview with Team Member One is scheduled.' },
    { user_id: team1.id, type: 'LEVEL_PASSED', title: 'Level Passed', body: 'Congratulations! You passed SQL Level 1.' },
    { user_id: admin1.id, type: 'MATERIAL_REPORT', title: 'New Material Report', body: 'A user reported an issue with a course material.' },
    { user_id: mentor2.id, type: 'REFRESH_REQUEST', title: 'Attribute Refresh Pending', body: 'Your attribute refresh request is under review.' },
  ];

  for (const n of notifData) {
    await prisma.notifications.create({
      data: {
        ...n,
        data: { seed: true },
        read_at: null,
      },
    });
  }
  console.log('  ✓ Notifications: 5');

  // ─────────────────────────────────────────────
  // 43. ADMIN INTERVENTIONS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.adminInterventions.create({
      data: {
        type: ['STATUS_OVERRIDE', 'SCORE_ADJUST', 'COOLDOWN_RESET', 'ROLE_CHANGE', 'DATA_CORRECTION'][i],
        admin_id: admin1.id,
        target_type: ['LevelAttempt', 'MemberAttribute', 'GoalLevelProgress', 'Users', 'Certificate'][i],
        target_id: [attempts[0].id, memberAttrs[0].id, glps[0].id, team1.id, memberAttrs[0].id][i],
        reason: `Seed intervention reason ${i + 1}`,
        before_data: { status: 'OLD' },
        after_data: { status: 'NEW' },
      },
    });
  }
  console.log('  ✓ AdminInterventions: 5');

  // ─────────────────────────────────────────────
  // 44. AUDIT LOGS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.auditLogs.create({
      data: {
        actor_id: users[i].id,
        action: ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'EXPORT'][i],
        entity_type: ['Users', 'Goals', 'Questions', 'Auth', 'ExportJobs'][i],
        entity_id: users[i].id,
        before_data: i === 1 ? { status: 'OLD' } : Prisma.DbNull,
        after_data: i === 1 ? { status: 'NEW' } : Prisma.DbNull,
        reason: `Seed audit ${i + 1}`,
        ip_address: `192.168.1.${10 + i}`,
        user_agent: 'SeedScript/1.0',
      },
    });
  }
  console.log('  ✓ AuditLogs: 5');

  // ─────────────────────────────────────────────
  // 45. EXPORT JOBS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.exportJobs.create({
      data: {
        requested_by: admin1.id,
        export_type: ['USERS', 'CERTIFICATES', 'PROGRESS', 'AUDIT', 'MATERIALS'][i],
        filters: { from: '2025-01-01', to: '2025-12-31' },
        status: ['COMPLETED', 'PENDING', 'PROCESSING', 'FAILED', 'COMPLETED'][i],
        file_key: i === 0 || i === 4 ? `exports/export-${i + 1}.csv` : null,
        completed_at: i === 0 || i === 4 ? new Date() : null,
      },
    });
  }
  console.log('  ✓ ExportJobs: 5');

  // ─────────────────────────────────────────────
  // 46. REFRESH TOKENS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.refreshTokens.create({
      data: {
        user_id: users[i].id,
        family_id: cryptoRandomUuid(),
        token_hash: `hash_refresh_${i + 1}_${Date.now()}`,
        user_agent: 'Mozilla/5.0 (Seed)',
        ip_address: `10.0.0.${i + 1}`,
        expires_at: new Date(Date.now() + 30 * 86400_000),
        revoked_at: i === 4 ? new Date() : null,
      },
    });
  }
  console.log('  ✓ RefreshTokens: 5');

  // ─────────────────────────────────────────────
  // 47. AUTH TOKENS (5)
  // ─────────────────────────────────────────────
  for (let i = 0; i < 5; i++) {
    await prisma.authTokens.create({
      data: {
        user_id: users[i].id,
        type: ['EMAIL_VERIFY', 'PASSWORD_RESET', 'MAGIC_LINK', 'EMAIL_VERIFY', 'PASSWORD_RESET'][i],
        token_hash: `hash_auth_${i + 1}_${Date.now()}`,
        expires_at: new Date(Date.now() + 24 * 3600_000),
        used_at: i < 2 ? new Date() : null,
      },
    });
  }
  console.log('  ✓ AuthTokens: 5');

  console.log('\n✅ Seed completed successfully!');
  console.log('────────────────────────────────────');
  console.log('Users (password: password123):');
  users.forEach((u) => console.log(`  • ${u.email}  [${u.system_role}]`));
  console.log('────────────────────────────────────');
}

/** Simple random hex string (no crypto import needed for seed) */
function cryptoRandom(len: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < len; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

function cryptoRandomUuid(): string {
  // Simple UUID v4-ish for seed (not cryptographically secure)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
