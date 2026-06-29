import { useState, useRef, useEffect } from "react";

// ── CONSTANTES ────────────────────────────────────────────────────────────────
const STEPS = [
  { id:"inscricao",       label:"Inscrição",   icon:"📋" },
  { id:"entrevista_prep", label:"Roteiro",     icon:"🗂️" },
  { id:"ata",             label:"Ata da Call", icon:"📞" },
  { id:"analise",         label:"Análise",     icon:"🔍" },
  { id:"diagnostico",     label:"Diagnóstico", icon:"📊" },
  { id:"caderno",         label:"Caderno",     icon:"📓" },
];
const SS = { pending:"pending", done:"done", active:"active" };
const EVENT_DATE = new Date("2025-07-11");

function daysUntil() {
  const now = new Date();
  const diff = Math.ceil((new Date("2026-07-11") - now) / (1000*60*60*24));
  return diff > 0 ? diff : 0;
}

// ── FIREBASE SYNC ─────────────────────────────────────────────────────────────
const FB_URL = "https://pe-na-areia-2026-default-rtdb.firebaseio.com/students.json";

async function saveStudents(data) {
  try {
    const clean = data.map(s => ({...s, ataPdfBase64:""}));
    await fetch(FB_URL, {
      method: "PUT",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify(clean)
    });
  } catch(e){ console.warn("Firebase save error:", e); }
}

async function loadStudents() {
  try {
    const res = await fetch(FB_URL);
    const data = await res.json();
    return Array.isArray(data) && data.length ? data : null;
  } catch(e){ return null; }
}

// ── MODELO ────────────────────────────────────────────────────────────────────
function initialStudent(name, niche, instagram="") {
  return {
    name, niche, instagram,
    briefing:"", roteiro:"",
    ataPdfName:"", ataPdfBase64:"",
    analise_ata:"", sintese_b:"",
    output_extensao:"", diagnostico:"",
    caderno:"",
    diagnosticoEnviado: false,
    checklist: { profissional:false, cartao:false, bio:false, senhaIg:false, senhaFb:false, whatsapp:false, postDefinido:false },
    notes: Array(6).fill(""),
    currentStep:0,
    stepStatus: STEPS.map((_,i)=> i===0 ? SS.active : SS.pending),
  };
}

const DEMO_BASE = [
  {...initialStudent("Kauã Pelizzari","Cabeleireiro B2C","kauapelizzari_hair"),
    briefing:"Nome: Kauã Pelizzari | Nicho: Cabeleireiro masculino | Cidade: Passo Fundo | Objetivo: atrair mais clientes via Instagram | Diferencial: especialista em degradê e barba | Ticket médio: R$80 | Já usa Instagram mas nunca fez tráfego pago",
    currentStep:1, stepStatus:[SS.done,SS.active,SS.pending,SS.pending,SS.pending,SS.pending]},
  {...initialStudent("Elenice Godoi","Bem-estar corporativo B2B","workuoficial"),
    briefing:"Nome: Elenice Godoi | Empresa: Work-U | Nicho: bem-estar corporativo | Cidade: Passo Fundo/RS | Objetivo: captar empresas para programas de saúde mental | Ticket: pacotes mensais B2B | Instagram pouco ativo, sem tráfego pago",
    currentStep:1, stepStatus:[SS.done,SS.active,SS.pending,SS.pending,SS.pending,SS.pending]},
];

// ── PROMPTS ───────────────────────────────────────────────────────────────────
function buildPromptA(briefing) {
return `## CONTEXTO
Você é a Iasmin, especialista em tráfego pago pela Volna Company. Estou prestes a fazer uma entrevista individual de 1 hora com um aluno do Pé na Areia — treinamento presencial de tráfego pago pelo botão Turbinar do Instagram.

## MATERIAIS
1. O briefing preenchido pelo aluno
2. O roteiro padrão da entrevista individual

## TAREFA
Adapte o roteiro padrão da entrevista para este aluno específico:
— Preencha a seção 'JÁ SABE PELO BRIEFING' de cada bloco com os dados reais do briefing
— Reescreva as perguntas obrigatórias com referências ao nicho, ao serviço e às respostas dele
— Adicione notas internas [NOTA] com o que observar com base no briefing
— Destaque em negrito as perguntas mais críticas com base no perfil
— Inclua no checklist técnico final:
  ☐ Senha do Instagram coletada
  ☐ Senha/acesso do Facebook coletado
  ☐ WhatsApp Business — número e acesso confirmado
— Mantenha a estrutura de blocos e os horários do roteiro original

## FORMATO DE SAÍDA
Entrevista completa, bloco a bloco, pronta para imprimir ou usar na tela durante a call.

[BRIEFING DO ALUNO]
${briefing}

[ROTEIRO PADRÃO]
BLOCO 1 (0:00–0:10) — Abertura e contexto
BLOCO 2 (0:10–0:25) — Negócio e posicionamento
BLOCO 3 (0:25–0:40) — Cliente ideal e processo de venda
BLOCO 4 (0:40–0:50) — Experiência com digital e Instagram
BLOCO 5 (0:50–0:60) — Metas, orçamento e próximos passos
CHECKLIST TÉCNICO FINAL — confirmar ao vivo na call`;
}

function buildPromptB(briefing, ata) {
return `## CONTEXTO
Você tem acesso a três materiais de um aluno do Pé na Areia (treinamento de tráfego pago pelo botão Turbinar do Instagram), da Volna Company.

## MATERIAIS
1. Briefing inicial preenchido pelo aluno
2. Entrevista individual personalizada — preenchida durante a call
3. Ata da reunião online

## TAREFA
Com base nesses três materiais:

1. Faça uma síntese do aluno em até 10 linhas cobrindo:
   — Quem é, o que faz, quem atende
   — Diferencial principal (palavras exatas dele/dela)
   — Principal gargalo de venda identificado
   — Meta declarada nos 30 dias
   — Orçamento mensal de anúncios
   — Post candidato a turbinar primeiro
   — Tom de voz e personalidade percebidos na entrevista

2. Monte o prompt completo para usar na extensão Claude in Chrome, com o perfil do Instagram aberto, para gerar:
   — Diagnóstico do perfil (posicionamento, conteúdo, tom, gaps)
   — 30 roteiros de criativos organizados por funil:
       • 10 de topo (awareness — atrair pessoas novas)
       • 10 de meio (consideração — nutrir e gerar confiança)
       • 10 de fundo (conversão — levar ao contato/agendamento)
   — Top 3 posts para turbinar primeiro, com justificativa

   Cada criativo deve ter:
       GANCHO: (primeira frase/texto do post)
       FORMATO: (Reel / Foto / Carrossel)
       IDEIA: (o que mostrar ou falar)
       CTA: (o que pedir para o seguidor fazer)

## IMPORTANTE
— Use o nicho, o serviço, o cliente ideal e o diferencial reais do aluno em cada criativo
— Nada genérico — cada gancho deve funcionar especificamente para este aluno
— O prompt gerado deve estar pronto para colar direto na extensão, sem edição

[BRIEFING]
${briefing}

[ATA DA REUNIÃO / PONTOS DA ENTREVISTA]
${ata}`;
}

function buildPromptD(outputExtensao) {
const hoje = new Date().toLocaleDateString("pt-BR");
return `## CONTEXTO
A seguir está o output bruto gerado pela extensão Claude in Chrome, com a análise do perfil do Instagram e os roteiros de criativos de um aluno do Pé na Areia.

## PROBLEMA A CORRIGIR
O texto pode estar em terceira pessoa (ela, o perfil dela, a aluna, o aluno).
Preciso que fique em segunda pessoa — falando diretamente com o aluno.
Exemplo:
  ANTES: 'O perfil dela está bem posicionado para...'
  DEPOIS: 'O seu perfil está bem posicionado para...'

## TAREFA
Reformate o output em um documento profissional para enviar ao aluno:

CAPA
  Título: Diagnóstico do seu perfil — [Nome do aluno]
  Subtítulo: Preparado pela Volna Company · Pé na Areia · ${hoje}

SEÇÃO 1 — DIAGNÓSTICO DO SEU PERFIL
  Segunda pessoa, linguagem direta e acolhedora.
  Tom: especialista que fala com clareza, não com jargão técnico.

SEÇÃO 2 — SEUS 30 ROTEIROS DE CRIATIVOS
  Organize em três grupos:
    TOPO DE FUNIL (10 criativos) — Para alcançar pessoas novas
    MEIO DE FUNIL (10 criativos) — Para nutrir quem já te segue
    FUNDO DE FUNIL (10 criativos) — Para converter em contato/agendamento
  Formato: GANCHO / FORMATO / IDEIA / CTA

SEÇÃO 3 — TOP 3 POSTS PARA TURBINAR PRIMEIRO
  Lista com justificativa e objetivo recomendado.
  Segunda pessoa: 'Comece turbinando este post porque...'

RODAPÉ
  'Preparado pela Volna Company · @iasmin.trafegopago · Passo Fundo, RS'
  'Dúvidas? Me chama no WhatsApp antes do dia 11.'

## REGRAS
— Segunda pessoa em todo o documento: você, seu, sua
— Tom direto, encorajador, sem floreio
— Não invente — reformate apenas o que veio no output
— Entregue o documento completo, pronto para salvar como PDF

[OUTPUT BRUTO DA EXTENSÃO]
${outputExtensao}`;
}

function buildPromptE(briefing, ata, diagnostico) {
return `## CONTEXTO
Você vai gerar o caderno de atividades personalizado de um aluno do Pé na Areia — treinamento presencial de tráfego pago pelo botão Turbinar, da Volna Company.

## MATERIAIS DO ALUNO
1. Briefing inicial preenchido pelo aluno
2. Ata da reunião / pontos da entrevista
3. Diagnóstico do perfil enviado ao aluno

## ESTRUTURA DO CADERNO

SEÇÃO 1 — Meu negócio em uma página
   Nome · Nicho · Serviço principal · Cliente ideal · Diferencial · Ticket médio

SEÇÃO 2 — Meu cliente ideal (ICP)
   Quem é · O que valoriza · Onde está no Instagram · Dores principais · O que o faz comprar

SEÇÃO 3 — O que eu vou turbinar (estratégia)
   Top 3 posts para turbinar (do diagnóstico)
   Por que cada um · Objetivo de cada impulsão

SEÇÃO 4 — Script de venda no WhatsApp
   — Script de primeiro contato (quando o lead chega)
   — Script de follow-up (quando o lead some)
   — Script de resposta para a objeção mais comum
   Personalize com o jeito de falar e o nicho do aluno

SEÇÃO 5 — Metas dos 30 dias
   Meta declarada · Orçamento mensal · Cálculo do ROI mínimo
   Espaço em branco para o aluno preencher no presencial

SEÇÃO 6 — Desafio dos 30 dias
   4 semanas · 1 post turbinado por semana
   Tabela: post turbinado · alcance · mensagens recebidas · resultado

## IMPORTANTE
— Tom direto, prático, sem floreio
— Espaços em branco onde o aluno deve completar no presencial
— Nada genérico — cada seção deve soar escrita especificamente para este aluno
— Formato: texto corrido com marcações claras de seção, pronto para diagramar

[BRIEFING]
${briefing}

[ATA DA REUNIÃO / PONTOS DA ENTREVISTA]
${ata}

[DIAGNÓSTICO ENVIADO AO ALUNO]
${diagnostico}`;
}

function msgEnvio(name) {
return `${name}, seu material personalizado está pronto! 🎯

✅ Diagnóstico do seu perfil do Instagram
✅ 30 roteiros de criativos para turbinar
✅ Top 3 posts para começar

Dá uma lida antes do dia 11 — e se tiver conteúdo a produzir baseado nos roteiros, já vai adiantando. No presencial a gente coloca tudo em prática!`;
}

// ── API ───────────────────────────────────────────────────────────────────────
async function callClaude(userContent) {
  const res = await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:1000,messages:[{role:"user",content:userContent}]})});
  const d = await res.json();
  return d.content?.[0]?.text || "Erro ao gerar resposta.";
}
async function callClaudePDF(base64, text) {
  const res = await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:1000,messages:[{role:"user",content:[
      {type:"document",source:{type:"base64",media_type:"application/pdf",data:base64}},{type:"text",text}
    ]}]})});
  const d = await res.json();
  return d.content?.[0]?.text || "Erro ao processar PDF.";
}

function exportHTML(title, content, studentName="") {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Inter',Arial,sans-serif;max-width:820px;margin:0 auto;padding:48px 32px;color:#1a2535;line-height:1.75;background:#fff}
  .cover{border-bottom:4px solid #2E86C1;padding-bottom:28px;margin-bottom:36px}
  .cover-brand{font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#2E86C1;margin-bottom:8px}
  .cover h1{font-size:1.8rem;font-weight:700;color:#0D1B2A;line-height:1.3}
  .cover-sub{font-size:0.85rem;color:#6B7A8D;margin-top:6px}
  pre{white-space:pre-wrap;font-family:'Inter',Arial,sans-serif;font-size:0.88rem;line-height:1.8}
  .footer{margin-top:48px;padding-top:16px;border-top:1px solid #dde3ec;font-size:0.72rem;color:#9aabb8;display:flex;justify-content:space-between}
</style>
</head><body>
<div class="cover">
  <div class="cover-brand">Volna Company · Pé na Areia</div>
  <h1>${title}</h1>
  <div class="cover-sub">Preparado pela Volna Company · @iasmin.trafegopago · ${new Date().toLocaleDateString("pt-BR")}</div>
</div>
<pre>${content}</pre>
<div class="footer">
  <span>Volna Company · @iasmin.trafegopago · Passo Fundo, RS</span>
  <span>Dúvidas? Me chama no WhatsApp antes do dia 11.</span>
</div>
</body></html>`;
  const blob = new Blob([html],{type:"text/html"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=`${title.replace(/\s+/g,"_")}.html`; a.click();
  URL.revokeObjectURL(url);
}

// ── COMPONENTES BASE ──────────────────────────────────────────────────────────
function AIBtn({onClick,loading,label}){
  return <button className="btn-ai" onClick={onClick} disabled={loading}>
    {loading?<span className="dots"><span/><span/><span/></span>:<>✦ {label}</>}
  </button>;
}
function CopyBtn({text,label="📋 Copiar"}){
  const [ok,setOk]=useState(false);
  return <button className="btn-copy-sm" onClick={()=>{navigator.clipboard.writeText(text);setOk(true);setTimeout(()=>setOk(false),2000);}}>
    {ok?"✓ Copiado!":label}
  </button>;
}
function OutputBox({content,label}){
  if(!content) return null;
  return <div className="output-box"><div className="output-label">{label}</div><pre className="output-content">{content}</pre></div>;
}
function PromptBox({title,content}){
  const [open,setOpen]=useState(false);
  if(!content) return null;
  return <div className="prompt-box">
    <div className="prompt-header">
      <span className="prompt-label">📌 {title}</span>
      <div style={{display:"flex",gap:6}}>
        <CopyBtn text={content}/>
        <button className="btn-copy-sm" onClick={()=>setOpen(o=>!o)}>{open?"▲ Ocultar":"▼ Ver prompt"}</button>
      </div>
    </div>
    {open && <pre className="prompt-content">{content}</pre>}
  </div>;
}
function NotesField({value,onChange}){
  return <div className="notes-wrap">
    <div className="notes-label">📝 Observações desta etapa</div>
    <textarea className="notes-area" value={value} onChange={e=>onChange(e.target.value)} placeholder="Anotações livres, pontos de atenção, lembretes..." rows={3}/>
  </div>;
}
function FieldArea({value,onChange,placeholder,rows=7}){
  return <textarea className="field-textarea" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} rows={rows}/>;
}
function TipBox({children}){return <div className="step-tip">{children}</div>;}
function WarnBox({children}){return <div className="warn-box">{children}</div>;}

// ── CHECKLIST TÉCNICO ─────────────────────────────────────────────────────────
const CL_ITEMS = [
  {key:"profissional", label:"Conta no modo Profissional confirmada"},
  {key:"cartao",       label:"Cartão no Meta cadastrado"},
  {key:"bio",          label:"Bio revisada — CTA claro e link funcionando"},
  {key:"postDefinido", label:"Primeiro post a turbinar definido"},
  {key:"senhaIg",      label:"Senha do Instagram coletada"},
  {key:"senhaFb",      label:"Senha/acesso do Facebook coletado"},
  {key:"whatsapp",     label:"WhatsApp Business — número e acesso confirmado"},
];
function Checklist({data,onChange}){
  const done = CL_ITEMS.filter(i=>data[i.key]).length;
  return <div className="checklist-wrap">
    <div className="checklist-header">
      <span className="checklist-title">✅ Checklist Técnico da Call</span>
      <span className="checklist-count">{done}/{CL_ITEMS.length}</span>
    </div>
    {CL_ITEMS.map(item=>(
      <label key={item.key} className="cl-item">
        <input type="checkbox" checked={!!data[item.key]} onChange={e=>onChange({...data,[item.key]:e.target.checked})}/>
        <span className={data[item.key]?"cl-done":""}>{item.label}</span>
      </label>
    ))}
  </div>;
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
function Dashboard({students,onSelect}){
  const dias = daysUntil();
  return <div className="dashboard">
    <div className="dash-header">
      <div>
        <h2 className="dash-title">Pé na Areia</h2>
        <p className="dash-sub">Volna Company · Turma Julho 2026</p>
      </div>
      <div className="countdown">
        <div className="countdown-num">{dias}</div>
        <div className="countdown-lbl">dias para o dia 11</div>
      </div>
    </div>
    <div className="dash-grid">
      {students.map((s,i)=>{
        const done = s.stepStatus.filter(x=>x===SS.done).length;
        const pct = Math.round((done/STEPS.length)*100);
        const cur = STEPS[s.currentStep];
        return <button key={i} className="dash-card" onClick={()=>onSelect(i)}>
          <div className="dash-card-top">
            <div className="dash-av">{s.name.split(" ").map(w=>w[0]).slice(0,2).join("")}</div>
            <div className="dash-card-info">
              <div className="dash-card-name">{s.name}</div>
              <div className="dash-card-niche">{s.niche}</div>
            </div>
            <div className={`dash-pct ${pct===100?"full":""}`}>{pct}%</div>
          </div>
          {s.instagram && <div className="dash-ig">@{s.instagram}</div>}
          <div className="dash-prog-wrap"><div className="dash-prog-bar" style={{width:`${pct}%`}}/></div>
          <div className="dash-stage">
            <span className={`dash-stage-dot ${s.stepStatus[s.currentStep]}`}/>
            {cur.icon} {cur.label}
            {s.diagnosticoEnviado && <span className="dash-enviado">✓ Diag. enviado</span>}
          </div>
        </button>;
      })}
    </div>
  </div>;
}

// ── ETAPAS ────────────────────────────────────────────────────────────────────
function StepInscricao({student,onUpdate,onAdvance,stepIdx}){
  return <div className="step-panel">
    <h3>📋 Briefing do Aluno</h3>
    <p className="hint">Cole as respostas do Google Forms. Quanto mais detalhe, melhor o resultado dos próximos prompts.</p>
    <label className="field-label">@ Instagram do aluno</label>
    <div className="ig-row">
      <span className="ig-at">@</span>
      <input className="ig-input" value={student.instagram||""} onChange={e=>onUpdate({instagram:e.target.value})} placeholder="usuario"/>
      {student.instagram && <a className="ig-link" href={`https://instagram.com/${student.instagram}`} target="_blank" rel="noreferrer">Abrir ↗</a>}
    </div>
    <label className="field-label">Respostas do Google Forms</label>
    <FieldArea value={student.briefing} onChange={v=>onUpdate({briefing:v})}
      placeholder="Nome, nicho, cidade, objetivo, diferencial, ticket médio, experiência com Instagram, fecha quantos de 10 contatos, orçamento mensal..." rows={9}/>
    <NotesField value={student.notes[stepIdx]} onChange={v=>{const n=[...student.notes];n[stepIdx]=v;onUpdate({notes:n});}}/>
    <button className="btn-primary" disabled={!student.briefing.trim()} onClick={onAdvance}>
      Briefing registrado → Gerar roteiro de entrevista
    </button>
  </div>;
}

function StepEntrevistaPrep({student,onUpdate,onAdvance,stepIdx}){
  const [loading,setLoading]=useState(false);
  const promptA = student.briefing ? buildPromptA(student.briefing) : "";
  async function gerar(){setLoading(true);const r=await callClaude(promptA);onUpdate({roteiro:r});setLoading(false);}
  return <div className="step-panel">
    <h3>🗂️ Roteiro de Entrevista — Prompt A</h3>
    <p className="hint">Personaliza a entrevista padrão com referências ao nicho e checklist técnico com campos de senha.</p>
    <TipBox><strong>Como usar:</strong> Clique em "Gerar" para rodar aqui, ou copie o Prompt A e cole no chat dedicado do aluno no Claude.</TipBox>
    {student.instagram && (
      <div className="ig-banner">
        🔗 Instagram: <a href={`https://instagram.com/${student.instagram}`} target="_blank" rel="noreferrer">instagram.com/{student.instagram}</a>
      </div>
    )}
    <div className="btn-row"><AIBtn onClick={gerar} loading={loading} label="Gerar roteiro personalizado"/></div>
    <PromptBox title="Prompt A — Chat do aluno no Claude" content={promptA}/>
    <OutputBox content={student.roteiro} label="Roteiro gerado"/>
    <NotesField value={student.notes[stepIdx]} onChange={v=>{const n=[...student.notes];n[stepIdx]=v;onUpdate({notes:n});}}/>
    {student.roteiro && <button className="btn-primary" onClick={onAdvance}>Entrevista realizada → Subir ata</button>}
  </div>;
}

function StepAta({student,onUpdate,onAdvance,stepIdx}){
  const fileRef=useRef();
  const [loading,setLoading]=useState(false);
  function handleFile(e){
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{onUpdate({ataPdfName:f.name,ataPdfBase64:r.result.split(",")[1]});};
    r.readAsDataURL(f);
  }
  async function processar(){
    setLoading(true);
    const r=await callClaudePDF(student.ataPdfBase64,"Extraia os principais pontos desta ata de entrevista do Pé na Areia. Organize em: (1) Situação atual do negócio, (2) Objetivos declarados, (3) Público-alvo identificado, (4) Diferenciais mencionados, (5) Dores e objeções, (6) Meta em 30 dias, (7) Orçamento mensal, (8) Post candidato a turbinar primeiro, (9) Acessos coletados (Instagram/Facebook/WhatsApp). Conciso, português brasileiro.");
    onUpdate({analise_ata:r}); setLoading(false);
  }
  const clDone = Object.values(student.checklist).filter(Boolean).length;
  return <div className="step-panel">
    <h3>📞 Ata da Call</h3>
    <p className="hint">Suba o PDF da entrevista. A IA extrai os pontos que alimentam o Prompt B. Complete o checklist técnico confirmado ao vivo na call.</p>
    <div className="upload-area" onClick={()=>fileRef.current.click()}>
      {student.ataPdfName ? <span className="upload-name">📄 {student.ataPdfName}</span> : <span className="upload-ph">Clique para subir o PDF da ata</span>}
      <input ref={fileRef} type="file" accept="application/pdf" style={{display:"none"}} onChange={handleFile}/>
    </div>
    {student.ataPdfName && <AIBtn onClick={processar} loading={loading} label="Extrair pontos da ata com IA"/>}
    <OutputBox content={student.analise_ata} label="Pontos extraídos da ata"/>
    <Checklist data={student.checklist} onChange={v=>onUpdate({checklist:v})}/>
    <NotesField value={student.notes[stepIdx]} onChange={v=>{const n=[...student.notes];n[stepIdx]=v;onUpdate({notes:n});}}/>
    {student.analise_ata && clDone===7 && <button className="btn-primary" onClick={onAdvance}>Ata processada + checklist ok → Gerar Prompt B</button>}
    {student.analise_ata && clDone<7 && <WarnBox>⚠ Complete o checklist técnico ({clDone}/7) antes de avançar.</WarnBox>}
  </div>;
}

function StepAnalise({student,onUpdate,onAdvance,stepIdx}){
  const [loading,setLoading]=useState(false);
  const ata = student.analise_ata||"";
  const promptB = student.briefing && ata ? buildPromptB(student.briefing,ata) : "";
  async function gerar(){setLoading(true);const r=await callClaude(promptB);onUpdate({sintese_b:r});setLoading(false);}
  return <div className="step-panel">
    <h3>🔍 Síntese + Prompt para Extensão — Prompt B</h3>
    <p className="hint">Sintetiza os 3 materiais e gera o Prompt C — pronto para colar na extensão Claude in Chrome com o Instagram do aluno aberto.</p>
    <TipBox>
      <strong>Fluxo:</strong><br/>
      1. Gere aqui → IA entrega o Prompt C da extensão<br/>
      2. Abra o Instagram do aluno no Chrome com extensão ativa{student.instagram && <> — <a href={`https://instagram.com/${student.instagram}`} target="_blank" rel="noreferrer" style={{color:"var(--foam)"}}>instagram.com/{student.instagram} ↗</a></>}<br/>
      3. Cole o Prompt C na extensão<br/>
      4. Copie o output bruto e cole na próxima etapa
    </TipBox>
    <div className="btn-row"><AIBtn onClick={gerar} loading={loading} label="Gerar síntese + Prompt C"/></div>
    <PromptBox title="Prompt B — Chat do aluno no Claude" content={promptB}/>
    <OutputBox content={student.sintese_b} label="Síntese + Prompt C gerado (para a extensão)"/>
    <NotesField value={student.notes[stepIdx]} onChange={v=>{const n=[...student.notes];n[stepIdx]=v;onUpdate({notes:n});}}/>
    {student.sintese_b && <button className="btn-primary" onClick={onAdvance}>Prompt C gerado → Formatar diagnóstico</button>}
  </div>;
}

function StepDiagnostico({student,onUpdate,onAdvance,stepIdx}){
  const [loading,setLoading]=useState(false);
  const [msgCopiada,setMsgCopiada]=useState(false);
  const promptD = student.output_extensao ? buildPromptD(student.output_extensao) : "";
  async function formatar(){setLoading(true);const r=await callClaude(promptD);onUpdate({diagnostico:r});setLoading(false);}
  function marcarEnviado(){
    onUpdate({diagnosticoEnviado:true});
    onAdvance();
  }
  function copiarMsg(){
    navigator.clipboard.writeText(msgEnvio(student.name));
    setMsgCopiada(true); setTimeout(()=>setMsgCopiada(false),2000);
  }
  return <div className="step-panel">
    <h3>📊 Diagnóstico para Envio — Prompt D</h3>
    <p className="hint">Cole o output bruto da extensão. O Prompt D corrige terceira → segunda pessoa e formata o documento profissional.</p>
    <TipBox><strong>⚠ Lembrete:</strong> A extensão escreve "o perfil dela", "a aluna". O Prompt D corrige automaticamente para "você", "seu", "sua".</TipBox>
    <label className="field-label">Output bruto da extensão Claude in Chrome</label>
    <FieldArea value={student.output_extensao||""} onChange={v=>onUpdate({output_extensao:v})}
      placeholder="Cole aqui o texto gerado pela extensão após rodar o Prompt C no Instagram do aluno..." rows={8}/>
    {student.output_extensao && <div className="btn-row"><AIBtn onClick={formatar} loading={loading} label="Formatar com Prompt D"/></div>}
    {student.output_extensao && <PromptBox title="Prompt D — Chat do aluno no Claude" content={promptD}/>}
    <OutputBox content={student.diagnostico} label="Diagnóstico formatado — pronto para enviar"/>
    {student.diagnostico && (
      <>
        <div className="msg-envio-box">
          <div className="msg-envio-label">💬 Mensagem de envio ao aluno (WhatsApp)</div>
          <pre className="msg-envio-text">{msgEnvio(student.name)}</pre>
          <button className="btn-copy-sm" onClick={copiarMsg}>{msgCopiada?"✓ Copiada!":"📋 Copiar mensagem"}</button>
        </div>
        <div className="action-row">
          <CopyBtn text={student.diagnostico} label="📋 Copiar diagnóstico"/>
          <button className="btn-export" onClick={()=>exportHTML(`Diagnóstico — ${student.name}`,student.diagnostico,student.name)}>⬇ Exportar HTML</button>
          {!student.diagnosticoEnviado
            ? <button className="btn-primary" onClick={marcarEnviado}>✓ Marcar como enviado ao aluno → Gerar caderno</button>
            : <div className="enviado-badge">✓ Diagnóstico enviado</div>}
        </div>
      </>
    )}
    <NotesField value={student.notes[stepIdx]} onChange={v=>{const n=[...student.notes];n[stepIdx]=v;onUpdate({notes:n});}}/>
  </div>;
}

function StepCaderno({student,onUpdate,stepIdx}){
  const [loading,setLoading]=useState(false);
  const ata = student.analise_ata||"";
  const promptE = student.briefing && ata && student.diagnostico ? buildPromptE(student.briefing,ata,student.diagnostico) : "";
  async function gerar(){
    setLoading(true);
    const r=await callClaude(promptE);
    onUpdate({caderno:r,stepStatus:STEPS.map(()=>SS.done)});
    setLoading(false);
  }
  return <div className="step-panel">
    <h3>📓 Caderno de Atividades — Prompt E</h3>
    <p className="hint">Gera o caderno personalizado com 6 seções: negócio em uma página, ICP, estratégia de turbinar, script de WhatsApp, metas e desafio dos 30 dias.</p>
    {!promptE && <WarnBox>⚠ Para gerar o caderno você precisa ter: briefing, ata da call e diagnóstico preenchidos nas etapas anteriores.</WarnBox>}
    <div className="btn-row"><AIBtn onClick={gerar} loading={loading} label="Gerar caderno personalizado"/></div>
    {promptE && <PromptBox title="Prompt E — Chat do aluno no Claude" content={promptE}/>}
    <OutputBox content={student.caderno} label="Caderno gerado — revisar e diagramar"/>
    {student.caderno && (
      <div className="action-row">
        <CopyBtn text={student.caderno} label="📋 Copiar"/>
        <button className="btn-export" onClick={()=>exportHTML(`Caderno — ${student.name}`,student.caderno,student.name)}>⬇ Exportar HTML</button>
        <div className="complete-badge">🎉 Aluno 100% preparado para o dia 11!</div>
      </div>
    )}
    <NotesField value={student.notes[stepIdx]} onChange={v=>{const n=[...student.notes];n[stepIdx]=v;onUpdate({notes:n});}}/>
  </div>;
}

// ── APP PRINCIPAL ─────────────────────────────────────────────────────────────
export default function App(){
  const [students,setStudents]=useState([]);
  const [loaded,setLoaded]=useState(false);
  const [syncing,setSyncing]=useState(false);
  const [syncOk,setSyncOk]=useState(false);
  const [view,setView]=useState("dash"); // "dash" | "student"
  const [selIdx,setSelIdx]=useState(0);
  const [activeStep,setActiveStep]=useState(null);
  const [showAdd,setShowAdd]=useState(false);
  const [newName,setNewName]=useState("");
  const [newNiche,setNewNiche]=useState("");
  const [newIg,setNewIg]=useState("");

  // 1. PERSISTÊNCIA — carrega ao montar
  useEffect(()=>{
    loadStudents().then(data=>{
      if(data && data.length) {
        setStudents(data);
      } else {
        // Firebase vazio — carrega demo apenas na primeira vez
        setStudents(DEMO_BASE);
      }
      setLoaded(true);
    });
  },[]);

  // Salva sempre que students muda (após carregado)
  useEffect(()=>{
    if(!loaded) return;
    setSyncing(true); setSyncOk(false);
    const t = setTimeout(async ()=>{
      await saveStudents(students);
      setSyncing(false); setSyncOk(true);
      setTimeout(()=>setSyncOk(false), 2000);
    }, 800); // debounce
    return ()=>clearTimeout(t);
  },[students,loaded]);

  const student = students[selIdx] || null;
  const displayStep = student ? (activeStep!==null ? activeStep : student.currentStep) : 0;

  function upd(patch){ setStudents(p=>p.map((s,i)=>i===selIdx?{...s,...patch}:s)); }

  function advance(){
    const next=student.currentStep+1;
    if(next>=STEPS.length) return;
    const st=[...student.stepStatus];
    st[student.currentStep]=SS.done; st[next]=SS.active;
    upd({currentStep:next,stepStatus:st});
    setActiveStep(next);
  }

  function deleteStudent(i){
    if(!window.confirm(`Excluir ${students[i].name}? Esta ação não pode ser desfeita.`)) return;
    setStudents(p => p.filter((_,idx) => idx !== i));
    if(selIdx >= i && selIdx > 0) setSelIdx(s => s-1);
    setView("dash");
  }

  function addStudent(){
    if(!newName.trim()) return;
    setStudents(p=>[...p,initialStudent(newName.trim(),newNiche.trim()||"A definir",newIg.trim().replace("@",""))]);
    setSelIdx(students.length); setActiveStep(0); setView("student");
    setShowAdd(false); setNewName(""); setNewNiche(""); setNewIg("");
  }

  function openStudent(i){ setSelIdx(i); setActiveStep(null); setView("student"); }

  const doneCount = student ? student.stepStatus.filter(s=>s===SS.done).length : 0;
  const pct = student ? Math.round((doneCount/STEPS.length)*100) : 0;
  const dias = daysUntil();
  const props = {student,onUpdate:upd,onAdvance:advance,stepIdx:displayStep};

  function renderStep(){
    switch(STEPS[displayStep].id){
      case "inscricao":       return <StepInscricao {...props}/>;
      case "entrevista_prep": return <StepEntrevistaPrep {...props}/>;
      case "ata":             return <StepAta {...props}/>;
      case "analise":         return <StepAnalise {...props}/>;
      case "diagnostico":     return <StepDiagnostico {...props}/>;
      case "caderno":         return <StepCaderno {...props}/>;
      default: return null;
    }
  }

  if(!loaded || !student) return <div style={{background:"#0D1B2A",minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",color:"#AED6F1",fontFamily:"Inter,sans-serif",flexDirection:"column",gap:12}}>
    <div style={{fontSize:"1.5rem"}}>🏖️</div>
    <div style={{fontSize:"0.9rem",opacity:0.7}}>{!loaded ? "Carregando dados..." : "Nenhum aluno cadastrado ainda"}</div>
    {loaded && !student && <button onClick={()=>setShowAdd(true)} style={{marginTop:8,padding:"10px 20px",background:"#2E86C1",color:"#fff",border:"none",borderRadius:10,cursor:"pointer",fontSize:"0.85rem",fontWeight:600}}>+ Adicionar primeiro aluno</button>}
  </div>;

  return <>
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Inter:wght@400;500;600&display=swap');
      *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
      :root{
        --navy:#0D1B2A;--navy2:#111F30;--ocean:#1B4F72;--wave:#2E86C1;--foam:#AED6F1;
        --sand:#F5E6C8;--gold:#D4A853;--white:#EEF4FA;--muted:#7A90A8;
        --done:#2ECC71;--panel:#152233;--border:rgba(174,214,241,0.11);
      }
      html,body{background:var(--navy);color:var(--white);font-family:'Inter',sans-serif;min-height:100vh}
      a{color:var(--foam);text-decoration:none}
      a:hover{text-decoration:underline}

      /* SHELL */
      .shell{display:flex;min-height:100vh;max-width:1140px;margin:0 auto}

      /* SIDEBAR */
      .sidebar{width:228px;flex-shrink:0;background:var(--navy2);border-right:1px solid var(--border);display:flex;flex-direction:column;padding:0 0 24px}
      .logo{padding:18px 16px 16px;border-bottom:1px solid var(--border)}
      .logo h1{font-family:'Syne',sans-serif;font-weight:800;font-size:1.3rem;color:var(--sand);letter-spacing:-0.02em;cursor:pointer}
      .logo p{font-size:0.62rem;color:var(--foam);opacity:0.5;text-transform:uppercase;letter-spacing:0.1em;margin-top:3px}
      .logo-dias{margin-top:10px;display:inline-flex;align-items:center;gap:6px;background:rgba(212,168,83,0.12);border:1px solid rgba(212,168,83,0.25);border-radius:20px;padding:4px 10px;font-size:0.72rem;color:var(--gold);font-weight:600}
      .sec-label{padding:14px 16px 6px;font-size:0.6rem;text-transform:uppercase;letter-spacing:0.12em;color:var(--muted)}
      .stu-btn{display:flex;align-items:center;gap:9px;padding:9px 14px;background:none;border:none;cursor:pointer;width:100%;text-align:left;color:var(--white);border-left:3px solid transparent;transition:background 0.15s}
      .stu-btn:hover{background:rgba(255,255,255,0.04)}
      .stu-btn.sel{background:rgba(46,134,193,0.13);border-left-color:var(--wave)}
      .stu-av{width:30px;height:30px;border-radius:50%;background:var(--ocean);display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-weight:700;font-size:0.7rem;color:var(--sand);flex-shrink:0}
      .stu-info{flex:1;min-width:0}
      .stu-name{font-size:0.8rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--white)}
      .stu-niche{font-size:0.65rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .stu-pct{font-size:0.68rem;font-weight:700;color:var(--foam);flex-shrink:0}
      .del-btn{background:none;border:none;cursor:pointer;font-size:0.75rem;opacity:0;padding:2px 4px;border-radius:4px;transition:opacity 0.15s,background 0.15s;flex-shrink:0}
      .stu-btn:hover .del-btn{opacity:0.5}
      .del-btn:hover{opacity:1 !important;background:rgba(231,76,60,0.2)}
      .stu-pct.full{color:var(--done)}
      .add-btn{margin:10px 14px 0;padding:8px 12px;background:rgba(212,168,83,0.1);border:1px dashed var(--gold);border-radius:10px;color:var(--gold);font-size:0.76rem;cursor:pointer;text-align:center;transition:background 0.15s}
      .add-btn:hover{background:rgba(212,168,83,0.2)}
      .add-form{margin:8px 14px;display:flex;flex-direction:column;gap:7px}
      .add-form input{background:rgba(255,255,255,0.07);border:1px solid rgba(255,255,255,0.13);border-radius:8px;padding:7px 10px;color:var(--white);font-size:0.79rem;outline:none}
      .add-form input::placeholder{color:var(--muted)}
      .add-form input:focus{border-color:var(--foam)}
      .add-row{display:flex;gap:6px}
      .add-row button{flex:1;padding:7px;border:none;border-radius:8px;cursor:pointer;font-size:0.74rem;font-weight:600}
      .add-row .ok{background:var(--wave);color:#fff}
      .add-row .cx{background:rgba(255,255,255,0.08);color:var(--muted)}

      /* MAIN */
      .main{flex:1;display:flex;flex-direction:column;overflow:hidden;background:var(--navy)}

      /* TOPBAR */
      .topbar{display:flex;align-items:center;gap:10px;padding:18px 24px 0}
      .topbar-back{background:none;border:none;color:var(--foam);cursor:pointer;font-size:0.8rem;display:flex;align-items:center;gap:4px;opacity:0.8}
      .topbar-back:hover{opacity:1}
      .mheader{padding:0 24px}
      .mheader h2{font-family:'Syne',sans-serif;font-weight:800;font-size:1.4rem;color:var(--sand)}
      .mheader p{font-size:0.79rem;color:var(--muted);margin-top:2px}
      .prog-wrap{height:4px;background:rgba(255,255,255,0.07);border-radius:2px;margin:12px 24px 0;overflow:hidden}
      .prog-bar{height:100%;background:linear-gradient(90deg,var(--wave),var(--foam));border-radius:2px;transition:width 0.4s}
      .prog-lbl{display:block;font-size:0.65rem;color:var(--muted);margin:4px 24px 0}

      /* STEP NAV */
      .snav{display:flex;gap:4px;padding:12px 24px;overflow-x:auto;scrollbar-width:none}
      .snav::-webkit-scrollbar{display:none}
      .sc{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 10px;min-width:76px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:9px;cursor:pointer;transition:all 0.15s;color:var(--muted)}
      .sc:hover{background:rgba(255,255,255,0.07)}
      .sc.cur{background:rgba(46,134,193,0.18);border-color:var(--wave);color:var(--white)}
      .sc.done-s{color:var(--done)}
      .sc-icon{font-size:1rem}
      .sc-lbl{font-size:0.59rem;font-weight:600;text-align:center;text-transform:uppercase;letter-spacing:0.05em}
      .sbdg{font-size:0.68rem;font-weight:700}
      .sbdg.done{color:var(--done)}.sbdg.active{color:var(--wave)}.sbdg.pending{color:rgba(255,255,255,0.17)}

      /* PANEL */
      .pwrap{flex:1;padding:0 24px 24px;overflow-y:auto}
      .step-panel{background:var(--panel);border:1px solid var(--border);border-radius:13px;padding:20px;display:flex;flex-direction:column;gap:13px}
      .step-panel h3{font-family:'Syne',sans-serif;font-size:1.02rem;font-weight:700;color:var(--sand)}
      .hint{font-size:0.8rem;color:var(--muted);line-height:1.55}
      .field-label{font-size:0.72rem;font-weight:600;color:var(--foam);text-transform:uppercase;letter-spacing:0.06em}

      /* IG */
      .ig-row{display:flex;align-items:center;gap:0;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:9px;overflow:hidden;max-width:320px}
      .ig-at{padding:0 8px 0 12px;color:var(--muted);font-size:0.85rem}
      .ig-input{flex:1;background:none;border:none;padding:9px 4px;color:var(--white);font-size:0.83rem;outline:none}
      .ig-link{padding:0 12px;color:var(--foam);font-size:0.78rem;font-weight:600;white-space:nowrap}
      .ig-banner{background:rgba(46,134,193,0.08);border:1px solid rgba(46,134,193,0.18);border-radius:8px;padding:9px 13px;font-size:0.8rem;color:var(--foam)}

      /* TIP / WARN */
      .step-tip{background:rgba(46,134,193,0.09);border:1px solid rgba(46,134,193,0.18);border-radius:8px;padding:10px 13px;font-size:0.79rem;color:var(--foam);line-height:1.6}
      .warn-box{background:rgba(212,168,83,0.09);border:1px solid rgba(212,168,83,0.22);border-radius:8px;padding:10px 13px;font-size:0.79rem;color:var(--gold);line-height:1.55}

      /* CHECKLIST */
      .checklist-wrap{background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px}
      .checklist-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}
      .checklist-title{font-size:0.78rem;font-weight:700;color:var(--sand);text-transform:uppercase;letter-spacing:0.06em}
      .checklist-count{font-size:0.78rem;font-weight:700;color:var(--foam)}
      .cl-item{display:flex;align-items:center;gap:9px;cursor:pointer;font-size:0.81rem;color:var(--white)}
      .cl-item input[type=checkbox]{width:15px;height:15px;accent-color:var(--wave);cursor:pointer;flex-shrink:0}
      .cl-done{text-decoration:line-through;color:var(--muted)}

      /* PROMPT BOX */
      .prompt-box{background:rgba(10,18,30,0.8);border:1px solid rgba(174,214,241,0.16);border-radius:9px;overflow:hidden}
      .prompt-header{display:flex;align-items:center;justify-content:space-between;padding:7px 12px;background:rgba(46,134,193,0.16);gap:8px;flex-wrap:wrap}
      .prompt-label{font-size:0.65rem;font-weight:700;text-transform:uppercase;letter-spacing:0.09em;color:var(--foam)}
      .prompt-content{padding:12px;font-size:0.73rem;line-height:1.65;color:rgba(220,235,248,0.87);white-space:pre-wrap;font-family:'Inter',monospace;max-height:240px;overflow-y:auto}

      /* OUTPUT */
      .output-box{background:rgba(10,20,34,0.7);border:1px solid rgba(174,214,241,0.1);border-radius:9px;overflow:hidden}
      .output-label{padding:6px 12px;background:rgba(46,134,193,0.13);font-size:0.62rem;text-transform:uppercase;letter-spacing:0.09em;color:var(--foam);font-weight:600}
      .output-content{padding:12px;font-size:0.78rem;line-height:1.7;color:rgba(238,244,250,0.9);white-space:pre-wrap;font-family:'Inter',sans-serif;max-height:340px;overflow-y:auto}

      /* MSG ENVIO */
      .msg-envio-box{background:rgba(46,204,113,0.06);border:1px solid rgba(46,204,113,0.18);border-radius:9px;padding:13px;display:flex;flex-direction:column;gap:8px}
      .msg-envio-label{font-size:0.7rem;font-weight:700;color:var(--done);text-transform:uppercase;letter-spacing:0.07em}
      .msg-envio-text{font-size:0.8rem;line-height:1.65;color:rgba(238,244,250,0.9);white-space:pre-wrap;font-family:'Inter',sans-serif}
      .enviado-badge{padding:8px 13px;background:rgba(46,204,113,0.12);border:1px solid rgba(46,204,113,0.25);border-radius:9px;color:var(--done);font-size:0.79rem;font-weight:600}

      /* TEXTAREA */
      .field-textarea{width:100%;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.09);border-radius:9px;padding:11px 13px;color:var(--white);font-size:0.81rem;font-family:'Inter',sans-serif;line-height:1.65;resize:vertical;outline:none;transition:border 0.15s}
      .field-textarea:focus{border-color:var(--wave)}
      .field-textarea::placeholder{color:var(--muted)}

      /* NOTES */
      .notes-wrap{border-top:1px solid var(--border);padding-top:11px;display:flex;flex-direction:column;gap:5px}
      .notes-label{font-size:0.67rem;font-weight:600;color:var(--foam);text-transform:uppercase;letter-spacing:0.07em;opacity:0.72}
      .notes-area{width:100%;background:rgba(212,168,83,0.05);border:1px solid rgba(212,168,83,0.16);border-radius:8px;padding:9px 11px;color:var(--white);font-size:0.79rem;font-family:'Inter',sans-serif;line-height:1.6;resize:vertical;outline:none;transition:border 0.15s}
      .notes-area:focus{border-color:var(--gold)}
      .notes-area::placeholder{color:rgba(212,168,83,0.35)}

      /* UPLOAD */
      .upload-area{border:2px dashed rgba(174,214,241,0.2);border-radius:9px;padding:24px;text-align:center;cursor:pointer;background:rgba(174,214,241,0.03);transition:all 0.15s}
      .upload-area:hover{border-color:var(--foam);background:rgba(174,214,241,0.07)}
      .upload-ph{color:var(--muted);font-size:0.82rem}
      .upload-name{color:var(--foam);font-size:0.82rem;font-weight:600}

      /* BUTTONS */
      .btn-row{display:flex;gap:7px;flex-wrap:wrap}
      .btn-primary{padding:10px 17px;background:var(--wave);color:#fff;border:none;border-radius:9px;font-size:0.83rem;font-weight:600;cursor:pointer;transition:all 0.15s;align-self:flex-start}
      .btn-primary:hover{background:#2471A3;transform:translateY(-1px)}
      .btn-primary:disabled{opacity:0.33;cursor:not-allowed;transform:none}
      .btn-secondary{padding:8px 13px;background:rgba(255,255,255,0.07);color:var(--foam);border:1px solid rgba(174,214,241,0.17);border-radius:9px;font-size:0.8rem;font-weight:500;cursor:pointer;transition:all 0.15s}
      .btn-secondary:hover{background:rgba(255,255,255,0.11)}
      .btn-export{padding:8px 13px;background:rgba(212,168,83,0.11);color:var(--gold);border:1px solid rgba(212,168,83,0.23);border-radius:9px;font-size:0.8rem;font-weight:600;cursor:pointer;transition:all 0.15s}
      .btn-export:hover{background:rgba(212,168,83,0.21)}
      .btn-ai{display:inline-flex;align-items:center;gap:7px;padding:10px 15px;background:linear-gradient(135deg,var(--ocean),var(--wave));color:#fff;border:none;border-radius:9px;font-size:0.83rem;font-weight:600;cursor:pointer;transition:all 0.15s;align-self:flex-start}
      .btn-ai:hover{opacity:0.88;transform:translateY(-1px)}
      .btn-ai:disabled{opacity:0.48;cursor:not-allowed;transform:none}
      .btn-copy-sm{padding:4px 10px;background:rgba(255,255,255,0.09);border:1px solid rgba(255,255,255,0.16);border-radius:6px;color:var(--white);font-size:0.69rem;font-weight:600;cursor:pointer;transition:all 0.15s;white-space:nowrap}
      .btn-copy-sm:hover{background:rgba(255,255,255,0.16)}
      .dots{display:flex;gap:4px;align-items:center}
      .dots span{width:5px;height:5px;background:#fff;border-radius:50%;animation:bop 0.9s infinite}
      .dots span:nth-child(2){animation-delay:0.15s}.dots span:nth-child(3){animation-delay:0.3s}
      @keyframes bop{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-5px)}}
      .action-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
      .complete-badge{padding:8px 13px;background:rgba(46,204,113,0.11);border:1px solid rgba(46,204,113,0.23);border-radius:9px;color:var(--done);font-size:0.8rem;font-weight:600}

      /* DASHBOARD */
      .dashboard{flex:1;padding:24px;overflow-y:auto}
      .dash-header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;flex-wrap:wrap;gap:12px}
      .dash-title{font-family:'Syne',sans-serif;font-weight:800;font-size:1.6rem;color:var(--sand)}
      .dash-sub{font-size:0.78rem;color:var(--muted);margin-top:3px}
      .countdown{text-align:center;background:rgba(212,168,83,0.1);border:1px solid rgba(212,168,83,0.25);border-radius:12px;padding:12px 20px}
      .countdown-num{font-family:'Syne',sans-serif;font-size:2rem;font-weight:800;color:var(--gold);line-height:1}
      .countdown-lbl{font-size:0.67rem;color:var(--gold);opacity:0.75;text-transform:uppercase;letter-spacing:0.08em;margin-top:2px}
      .dash-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
      .dash-card{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:16px;cursor:pointer;text-align:left;transition:all 0.15s;display:flex;flex-direction:column;gap:9px}
      .dash-card:hover{border-color:var(--wave);background:rgba(46,134,193,0.08);transform:translateY(-2px)}
      .dash-card-top{display:flex;align-items:center;gap:10px}
      .dash-av{width:36px;height:36px;border-radius:50%;background:var(--ocean);display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-weight:700;font-size:0.78rem;color:var(--sand);flex-shrink:0}
      .dash-card-info{flex:1;min-width:0}
      .dash-card-name{font-size:0.88rem;font-weight:700;color:var(--white);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .dash-card-niche{font-size:0.7rem;color:var(--muted)}
      .dash-pct{font-size:1rem;font-weight:800;color:var(--foam);font-family:'Syne',sans-serif}
      .dash-pct.full{color:var(--done)}
      .dash-ig{font-size:0.7rem;color:var(--muted)}
      .dash-prog-wrap{height:3px;background:rgba(255,255,255,0.07);border-radius:2px;overflow:hidden}
      .dash-prog-bar{height:100%;background:linear-gradient(90deg,var(--wave),var(--foam));border-radius:2px;transition:width 0.4s}
      .dash-stage{font-size:0.73rem;color:var(--muted);display:flex;align-items:center;gap:5px;flex-wrap:wrap}
      .dash-stage-dot{width:6px;height:6px;border-radius:50%;background:var(--muted);flex-shrink:0}
      .dash-stage-dot.active{background:var(--wave)}
      .dash-stage-dot.done{background:var(--done)}
      .dash-enviado{margin-left:auto;font-size:0.67rem;color:var(--done);font-weight:600}
      .dash-add-card{background:rgba(212,168,83,0.06);border:1px dashed rgba(212,168,83,0.28);border-radius:12px;padding:16px;cursor:pointer;text-align:center;color:var(--gold);font-size:0.82rem;font-weight:600;transition:all 0.15s;min-height:100px;display:flex;align-items:center;justify-content:center}
      .dash-add-card:hover{background:rgba(212,168,83,0.12)}

      .sync-badge{font-size:0.8rem;color:var(--muted);transition:all 0.3s;opacity:0.6}
      .sync-badge.syncing{color:var(--foam);opacity:1;animation:spin 1s linear infinite}
      .sync-badge.ok{color:var(--done);opacity:1}
      @keyframes spin{from{display:inline-block;transform:rotate(0deg)}to{display:inline-block;transform:rotate(360deg)}}
      @media(max-width:680px){
        .shell{flex-direction:column}
        .sidebar{width:100%;border-right:none;border-bottom:1px solid var(--border)}
        .snav{padding:8px 14px}
        .topbar,.mheader{padding-left:14px;padding-right:14px}
        .prog-wrap,.prog-lbl{margin-left:14px;margin-right:14px}
        .pwrap{padding:0 14px 20px}
        .dashboard{padding:16px}
        .dash-grid{grid-template-columns:1fr}
      }
    `}</style>

    <div className="shell">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="logo">
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
            <h1 onClick={()=>setView("dash")}>Pé na Areia</h1>
            <span className={`sync-badge ${syncing?"syncing":syncOk?"ok":""}`} title={syncing?"Salvando...":syncOk?"Salvo!":"Sincronizado"}>
              {syncing?"⟳":syncOk?"✓":"☁"}
            </span>
          </div>
          <p>Volna Company · Jul/2026</p>
          <div className="logo-dias">🏖️ {dias} dias para o dia 11</div>
        </div>
        <div className="sec-label">Alunos</div>
        {students.map((s,i)=>{
          const dp=Math.round((s.stepStatus.filter(x=>x===SS.done).length/STEPS.length)*100);
          return <div key={i} className={`stu-btn ${view==="student"&&i===selIdx?"sel":""}`} style={{cursor:"default"}}>
            <div style={{display:"flex",alignItems:"center",gap:9,flex:1,cursor:"pointer"}} onClick={()=>openStudent(i)}>
              <div className="stu-av">{s.name.split(" ").map(w=>w[0]).slice(0,2).join("")}</div>
              <div className="stu-info">
                <div className="stu-name">{s.name}</div>
                <div className="stu-niche">{s.niche}</div>
              </div>
              <span className={`stu-pct ${dp===100?"full":""}`}>{dp}%</span>
            </div>
            <button className="del-btn" onClick={e=>{e.stopPropagation();deleteStudent(i);}} title="Excluir aluno">🗑</button>
          </div>;
        })}
        {showAdd?(
          <div className="add-form">
            <input placeholder="Nome do aluno" value={newName} onChange={e=>setNewName(e.target.value)}/>
            <input placeholder="Nicho (ex: Dentista B2C)" value={newNiche} onChange={e=>setNewNiche(e.target.value)}/>
            <input placeholder="@ Instagram (sem @)" value={newIg} onChange={e=>setNewIg(e.target.value)}/>
            <div className="add-row">
              <button className="ok" onClick={addStudent}>Adicionar</button>
              <button className="cx" onClick={()=>setShowAdd(false)}>Cancelar</button>
            </div>
          </div>
        ):(
          <button className="add-btn" onClick={()=>setShowAdd(true)}>+ Novo aluno</button>
        )}
      </aside>

      {/* MAIN */}
      <main className="main">
        {view==="dash" ? (
          <Dashboard students={students} onSelect={openStudent}/>
        ) : (
          <>
            <div className="topbar">
              <button className="topbar-back" onClick={()=>setView("dash")}>← Voltar ao painel</button>
            </div>
            <div className="mheader" style={{paddingTop:8}}>
              <h2>{student?.name}</h2>
              <p>{student?.niche}{student?.instagram&&` · @${student.instagram}`} · Etapa {(student?.currentStep||0)+1} de {STEPS.length}</p>
            </div>
            {student && <><div className="prog-wrap"><div className="prog-bar" style={{width:`${pct}%`}}/></div>
            <span className="prog-lbl">{doneCount} de {STEPS.length} etapas concluídas</span></>}
            <div className="snav">
              {student && STEPS.map((step,i)=>{
                const st=student.stepStatus[i];
                return <button key={step.id} className={`sc ${displayStep===i?"cur":""} ${st===SS.done?"done-s":""}`} onClick={()=>setActiveStep(i)}>
                  <span className={`sbdg ${st}`}>{st===SS.done?"✓":st===SS.active?"●":"○"}</span>
                  <span className="sc-icon">{step.icon}</span>
                  <span className="sc-lbl">{step.label}</span>
                </button>;
              })}
            </div>
            <div className="pwrap">{student && renderStep()}</div>
          </>
        )}
      </main>
    </div>
  </>;
}
