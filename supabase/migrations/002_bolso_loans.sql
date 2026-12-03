-- Meu bolso: aba "Empréstimos" (eu emprestei / peguei emprestado)
-- kind: 'lent' = a pessoa me deve · 'borrowed' = eu devo
-- rate: juros simples ao mês, em %. payments: [{ "date": "AAAA-MM-DD", "value": 50 }]
create table if not exists bolso_loans (
  user_id uuid not null references auth.users(id) on delete cascade,
  id bigint not null,
  kind text not null default 'lent' check (kind in ('lent','borrowed')),
  person text not null default '',
  amount numeric(12,2) not null default 0,
  rate numeric(6,2) not null default 0,
  start_date date not null default current_date,
  due_date date,
  note text not null default '',
  payments jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table bolso_loans enable row level security;

drop policy if exists "bolso_loans own" on bolso_loans;
create policy "bolso_loans own" on bolso_loans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
