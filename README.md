# Matematik Optik (Render)

Express sunucusu `public/index.html` uygulamasını sunar ve veriyi `/api/data` ile JSON olarak saklar.

## Render ayarları (Web Service)
- Build Command: `npm install`
- Start Command: `npm start`
- Environment: `ADMIN_API_KEY` (uygulamaya girilecek şifre), `SUPABASE_URL`, `SUPABASE_KEY`

## Supabase tablosu (kalıcı saklama için, bir kez)
```sql
create table if not exists app_state (
  id text primary key,
  data jsonb not null default '{}',
  updated_at timestamptz default now()
);
```
Supabase tanımlı değilse veri yerel dosyaya yazılır; Render yeniden başlayınca silinir.
Uygulama açılışta anahtarı sorar, aynı tarayıcıda hatırlar.
