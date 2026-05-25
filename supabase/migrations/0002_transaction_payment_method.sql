-- ============================================================
-- Adiciona coluna payment_method à tabela transactions
-- (forma de pagamento: Pix, Boleto, Débito, Cartão de crédito, TED/DOC, Dinheiro, Outros)
-- ============================================================

alter table public.transactions
  add column if not exists payment_method text;

create index if not exists transactions_payment_method_idx
  on public.transactions(payment_method);
