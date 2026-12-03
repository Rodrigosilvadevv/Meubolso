import { useState } from 'react'
import { Browser } from '@capacitor/browser'
import { isNative } from './nativeAuth.js'

// Links legais exigidos pela Apple na tela de assinatura.
// No app de iPhone, <a target="_blank"> dentro do WebView não abre nada: por isso
// os links externos abrem pelo Safari interno (@capacitor/browser).
export const EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
// Se a Política estiver publicada num site, defina VITE_PRIVACY_URL (https://...) no .env.
// Sem ela, a página que vem dentro do app (public/privacidade.html) abre numa janela por cima.
const PRIVACY_URL = import.meta.env.VITE_PRIVACY_URL || ''

export const openUrl = async url => {
  if (isNative) {
    try { await Browser.open({ url }); return } catch {}
  }
  window.open(url, '_blank', 'noopener')
}

function Sheet({ src, title, onClose }) {
  return (
    <div className="legal-sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="legal-bar">
        <strong>{title}</strong>
        <button type="button" className="ghost" onClick={onClose}>Fechar</button>
      </div>
      <iframe src={src} title={title} />
    </div>
  )
}

export function Policy({ label = 'Política de Privacidade' }) {
  const [open, setOpen] = useState(false)
  const click = e => {
    e.preventDefault()
    if (PRIVACY_URL) openUrl(PRIVACY_URL)
    else setOpen(true)
  }
  return (
    <>
      <a href={PRIVACY_URL || '/privacidade.html'} onClick={click}>{label}</a>
      {open && <Sheet src="/privacidade.html" title="Política de Privacidade" onClose={() => setOpen(false)} />}
    </>
  )
}

export function Eula({ label = 'Termos de Uso (EULA)' }) {
  return <a href={EULA_URL} onClick={e => { e.preventDefault(); openUrl(EULA_URL) }}>{label}</a>
}

// Bloco que vai junto de qualquer botão de assinar
export function LegalLinks() {
  return (
    <p className="tiny legal-links">
      Ao assinar, você concorda com os <Eula label="Termos de Uso (EULA)" /> e com a <Policy label="Política de Privacidade" />.
    </p>
  )
}

// Condições exigidas pela Apple (Guideline 3.1.2), mostradas logo abaixo de cada botão de assinar:
// nome, duração, preço, o que acontece depois do teste e links funcionais para Termos e Privacidade.
export function SubTerms({ name, price, intro }) {
  return (
    <div className="tiny sub-terms">
      {intro?.free ? (
        <p><strong>{intro.period} grátis</strong>, depois <strong>{price} por mês</strong>. Ao fim do teste, o valor de {price} será cobrado automaticamente na sua conta Apple e renovado todo mês até você cancelar.</p>
      ) : intro?.priceString ? (
        <p><strong>{intro.priceString} por {intro.period}</strong>, depois <strong>{price} por mês</strong>, cobrados automaticamente na sua conta Apple e renovados todo mês até você cancelar.</p>
      ) : (
        <p><strong>{name}: {price} por mês</strong>, assinatura mensal (1 mês) com renovação automática. Cobrado na sua conta Apple ao confirmar a compra e renovado todo mês até você cancelar.</p>
      )}
      <p>Cancele em Ajustes → seu nome → Assinaturas pelo menos 24 horas antes do fim do período para não ser cobrado. <Eula label="Termos de Uso (EULA)" /> · <Policy label="Política de Privacidade" /></p>
    </div>
  )
}
