# Sistema de Agendamento de Consultas Médicas: DCC060, Grupo 11

Projeto composto por três partes:

| Pasta | Conteúdo |
|---|---|
| `banco/` | Scripts SQL do trabalho (PostgreSQL) |
| `dcc060-clinica-medica/` | API REST em Node.js + Express |
| `dcc060-clinica-medica-front/` | Interface web (HTML, CSS e JavaScript) |

## Pré-requisitos

- PostgreSQL 14 ou superior (testado no 16)
- Node.js 18 ou superior
- Python 3 (só para servir a interface; qualquer servidor de arquivos estáticos serve)

---

## 1. Banco de dados

Crie o banco e execute os scripts **na ordem**:

```bash
cd banco
createdb -U postgres clinica_medica
psql -U postgres -d clinica_medica -f 01_esquema.sql
psql -U postgres -d clinica_medica -f 02_carga.sql
psql -U postgres -d clinica_medica -f 05_visoes.sql
```

| Script | Conteúdo |
|---|---|
| `01_esquema.sql` | Criação das tabelas e restrições (pode ser reexecutado: remove e recria as tabelas) |
| `02_carga.sql` | Carga de dados fictícios determinísticos (20 mil pacientes, cerca de 270 mil consultas) |
| `03_verificacao.sql` | 54 testes das restrições; o resumo final deve mostrar `OK = 54` |
| `04_consultas.sql` | Consultas SQL (seção 8 do relatório) |
| `05_visoes.sql` | Visões (seção 9 do relatório) |

Para executar os testes e as consultas:

```bash
psql -U postgres -d clinica_medica -f 03_verificacao.sql
psql -U postgres -d clinica_medica -f 04_consultas.sql
```

No pgAdmin, o mesmo resultado é obtido abrindo cada arquivo no Query Tool do banco
`clinica_medica` e executando na ordem acima.

**Alternativa com Docker:** dentro de `banco/`, `docker compose up -d` cria o banco e executa
01, 02 e 05 automaticamente (usuário `postgres`, senha `postgres`, porta 5432).

---

## 2. API

```bash
cd dcc060-clinica-medica
cp .env.example .env        # no Windows (cmd): copy .env.example .env
npm install
npm start
```

No `.env`, ajuste `DB_USER` e `DB_PASSWORD` para o seu PostgreSQL, se forem diferentes de
`postgres`/`postgres`.

A API fica em http://localhost:3000. Documentação interativa (Swagger) em
http://localhost:3000/api-docs.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/pacientes?busca=&pagina=&limite=` | Lista paginada; busca por nome ou CPF |
| GET | `/api/pacientes/:id` | Detalhe do paciente (com convênio vigente e total de consultas) |
| POST | `/api/pacientes` | Cadastra paciente (cadastra o CEP, se for novo) |
| PUT | `/api/pacientes/:id` | Atualiza paciente |
| DELETE | `/api/pacientes/:id` | Exclui paciente sem histórico (consultas ou carteirinha impedem, por `ON DELETE RESTRICT`) |
| GET | `/api/ceps/:cep` | Cidade e UF de um CEP cadastrado |

---

## 3. Interface

Com a API em execução, em outro terminal:

```bash
cd dcc060-clinica-medica-front
python -m http.server 8080
```

Acesse **http://localhost:8080** (a API aceita requisições das portas 8080, 5500 e 5501).

A interface permite listar, buscar, visualizar, cadastrar, editar e excluir pacientes.

---

## Solução de problemas

| Sintoma | Causa provável |
|---|---|
| `password authentication failed` ao abrir a lista | Usuário ou senha do `.env` diferentes dos do PostgreSQL |
| `relation "paciente" does not exist` | Scripts 01 e 02 não executados no banco `clinica_medica` |
| `EADDRINUSE: port 3000` | Outra aplicação usando a porta 3000; altere `PORT` no `.env` e o `API_BASE_URL` no início do `script.js` |
| Página abre, mas sem pacientes, com erro de CORS no console | Interface servida em porta diferente de 8080, 5500 ou 5501 |