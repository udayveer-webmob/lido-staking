import type { ReactNode } from 'react'

export function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="card">
      <header className="card-header">
        <h2>{title}</h2>
        {subtitle && <p className="card-subtitle">{subtitle}</p>}
      </header>
      {children}
    </section>
  )
}

export function ConnectGate({ children }: { children: ReactNode }) {
  return <div className="connect-gate">{children}</div>
}
