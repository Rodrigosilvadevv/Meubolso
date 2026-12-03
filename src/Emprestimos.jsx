import { useState } from 'react'
import { Num, toISO } from './Extras'

const cents = n => Math.round((Number(n) || 0) * 100) / 100
const fmtDate = iso => (iso ? new Date(iso + 'T00:00').toLocaleDateString('pt-BR') : '')
const dayDiff = (a, b) => Math.round((b - a) / 864e5)

// Meses completos entre duas datas (para juros simples ao mês)
function fullMonths(fromIso, to) {
  if (!fromIso) return 0
  const a = new Date(fromIso + 'T00:00')
  let n = (to.getFullYear() - a.getFullYear()) * 12 + (to.getMonth() - a.getMonth())
  if (to.getDate() < a.getDate()) n--
  return Math.max(0, n)
}

// Juros simples ao mês sobre o valor emprestado, contados até hoje
// (ou até a data de vencimento, se ela já passou e a pessoa marcou "parar juros no vencimento").
export function loanStatus(l, today = new Date()) {
  const months = fullMonths(l.start, today)
  const interest = cents(l.amount * (l.rate / 100) * months)
  const total = cents(l.amount + interest)
  const paid = cents((l.payments || []).reduce((a, p) => a + Number(p.value || 0), 0))
  const left = cents(Math.max(0, total - paid))
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = l.due ? dayDiff(t0, new Date(l.due + 'T00:00')) : null
  return { months, interest, total, paid, left, days, done: left === 0 && total > 0 }
}

const blank = kind => ({ id: 0, kind, person: '', amount: 0, rate: 0, start: toISO(new Date()), due: '', note: '', payments: [] })

function LoanForm({ l, act, say, onDone }) {
  const [d, setD] = useState(l)
  const [busy, setBusy] = useState(false)
  const save = async e => {
    e.preventDefault()
    if (busy) return
    if (!d.person.trim()) return say('Informe o nome da pessoa.')
    if (!(d.amount > 0)) return say('Informe o valor emprestado.')
    setBusy(true)
    const ok = await act.saveLoan(d)
    setBusy(false)
    if (ok) { say('Empréstimo salvo'); onDone() }
  }
  return (
    <form className="form" onSubmit={save}>
      <div className="seg">
        <button type="button" className={d.kind === 'lent' ? 'on' : ''} onClick={() => setD({ ...d, kind: 'lent' })}>Eu emprestei</button>
        <button type="button" className={d.kind === 'borrowed' ? 'on' : ''} onClick={() => setD({ ...d, kind: 'borrowed' })}>Peguei emprestado</button>
      </div>
      <label>{d.kind === 'lent' ? 'Para quem' : 'De quem'}<input value={d.person} placeholder="Nome da pessoa" onChange={e => setD({ ...d, person: e.target.value })} /></label>
      <label>Valor<Num placeholder="Ex.: 500" value={d.amount} onChange={v => setD({ ...d, amount: v })} /></label>
      <label>Juros ao mês (%) — deixe 0 se não tiver<Num placeholder="Ex.: 2" value={d.rate} onChange={v => setD({ ...d, rate: v })} /></label>
      <label>Data do empréstimo<input type="date" value={d.start} onChange={e => setD({ ...d, start: e.target.value })} /></label>
      <label>Data para pagar<input type="date" value={d.due} onChange={e => setD({ ...d, due: e.target.value })} /></label>
      <label>Observação<input value={d.note} placeholder="Opcional" onChange={e => setD({ ...d, note: e.target.value })} /></label>
      <button className="cta" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
      <button type="button" className="ghost" onClick={onDone}>Cancelar</button>
    </form>
  )
}

function LoanCard({ l, act, m, say, onEdit }) {
  const [v, setV] = useState(0)
  const [busy, setBusy] = useState(false)
  const st = loanStatus(l)
  const lent = l.kind === 'lent'
  const pay = async e => {
    e.preventDefault()
    if (!v || busy) return
    setBusy(true)
    const ok = await act.saveLoan({ ...l, payments: [...(l.payments || []), { date: toISO(new Date()), value: Math.min(v, st.left || v) }] })
    setBusy(false)
    if (ok) { setV(0); say(cents(st.left - v) <= 0 ? 'Quitado! 🎉' : 'Pagamento registrado') }
  }
  const del = async () => { if (await act.removeLoan(l.id)) say('Empréstimo removido') }
  const due = st.done ? 'Quitado'
    : st.days === null ? 'Sem data para pagar'
      : st.days < 0 ? `Atrasado há ${-st.days} ${st.days === -1 ? 'dia' : 'dias'} (venceu ${fmtDate(l.due)})`
        : st.days === 0 ? 'Vence hoje'
          : `Vence em ${st.days} ${st.days === 1 ? 'dia' : 'dias'} (${fmtDate(l.due)})`
  return (
    <section className={st.done ? '' : st.days !== null && st.days < 0 ? 'danger' : ''}>
      <h2>{l.person || 'Sem nome'}</h2>
      <p className="muted">{lent ? 'Te deve' : 'Você deve'}</p>
      <p className="big">{m(st.left)}</p>
      <p className="tiny">{due}</p>
      <ul className="list">
        <li><span>Valor emprestado<small>em {fmtDate(l.start)}</small></span><em>{m(l.amount)}</em></li>
        {l.rate > 0 && <li><span>Juros ({String(l.rate).replace('.', ',')}% ao mês)<small>{st.months} {st.months === 1 ? 'mês' : 'meses'} até hoje</small></span><em>{m(st.interest)}</em></li>}
        <li><span>Total com juros</span><em>{m(st.total)}</em></li>
        <li><span>Já {lent ? 'recebido' : 'pago'}</span><em>{m(st.paid)}</em></li>
      </ul>
      {l.note && <p className="tiny">{l.note}</p>}
      {(l.payments || []).length > 0 && (
        <p className="tiny">Pagamentos: {l.payments.map(p => `${fmtDate(p.date)} ${m(p.value)}`).join(' · ')}</p>
      )}
      {!st.done && (
        <form className="form" onSubmit={pay}>
          <Num placeholder={`Valor ${lent ? 'recebido' : 'pago'}`} aria-label="Valor do pagamento" value={v} onChange={setV} />
          <button className="cta" disabled={busy}>{busy ? 'Salvando…' : lent ? 'Registrar recebimento' : 'Registrar pagamento'}</button>
        </form>
      )}
      <button className="ghost" type="button" onClick={onEdit}>Editar</button>
      <button className="ghost" type="button" onClick={del}>Remover</button>
    </section>
  )
}

export function Emprestimos({ s, act, m, say }) {
  const [edit, setEdit] = useState(null)
  const loans = s.loans || []
  const open = loans.map(l => ({ l, st: loanStatus(l) }))
  const owedToMe = cents(open.filter(x => x.l.kind === 'lent').reduce((a, x) => a + x.st.left, 0))
  const iOwe = cents(open.filter(x => x.l.kind === 'borrowed').reduce((a, x) => a + x.st.left, 0))
  // Primeiro os que não foram quitados, ordenados pela data de pagar
  const sorted = [...open].sort((a, b) => (a.st.done - b.st.done) || ((a.l.due || '9999') .localeCompare(b.l.due || '9999')))
  return (
    <div className="grid">
      <section className="hero-card">
        <h2>Empréstimos</h2>
        <div className="stats">
          <div><small>Me devem</small><strong>{m(owedToMe)}</strong></div>
          <div><small>Eu devo</small><strong>{m(iOwe)}</strong></div>
        </div>
        {!edit && (
          <>
            <button className="cta" onClick={() => setEdit(blank('lent'))}>Eu emprestei dinheiro</button>
            <button className="ghost" onClick={() => setEdit(blank('borrowed'))}>Peguei dinheiro emprestado</button>
          </>
        )}
      </section>
      {edit && (
        <section className="wide">
          <h2>{edit.id ? 'Editar empréstimo' : 'Novo empréstimo'}</h2>
          <LoanForm key={edit.id || 'novo'} l={edit} act={act} say={say} onDone={() => setEdit(null)} />
        </section>
      )}
      {loans.length === 0 && !edit && <section className="wide"><p className="muted">Anote aqui quando emprestar dinheiro para alguém (ou pegar emprestado): quanto foi, se tem juros e quando é para pagar. O app mostra quanto ainda falta e avisa quando atrasar.</p></section>}
      {sorted.map(({ l }) => <LoanCard key={l.id} l={l} act={act} m={m} say={say} onEdit={() => { setEdit(l); window.scrollTo({ top: 0 }) }} />)}
    </div>
  )
}

// Avisos para o sino: empréstimos vencendo em até 3 dias ou atrasados
export function loanAlerts(s, m) {
  return (s.loans || []).flatMap(l => {
    const st = loanStatus(l)
    if (st.done || st.days === null || st.days > 3) return []
    const who = l.person || 'alguém'
    const txt = l.kind === 'lent' ? `${who} te deve ${m(st.left)}.` : `Você deve ${m(st.left)} para ${who}.`
    if (st.days < 0) return [{ id: 'loan' + l.id, tone: 'bad', title: `Empréstimo atrasado: ${who}`, text: txt, tab: 'emprestimos' }]
    return [{ id: 'loan' + l.id, tone: 'warn', title: `Empréstimo de ${who} vence ${st.days === 0 ? 'hoje' : st.days === 1 ? 'amanhã' : `em ${st.days} dias`}`, text: txt, tab: 'emprestimos' }]
  })
}
