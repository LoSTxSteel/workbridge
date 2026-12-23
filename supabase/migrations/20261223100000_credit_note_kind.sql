-- Credit notes are a third kind of document. (A new enum value has to be committed before it can be used.)
alter type public.document_kind add value if not exists 'credit_note';
