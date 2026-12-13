# GestorDoa

Sistema web de gestão de doações e entregas de cestas básicas para a **Associação Mesa Solidária** (ONG fictícia, banco de alimentos da Zona Leste de São Paulo). Projeto Integrador Extensionista II do curso de Análise e Desenvolvimento de Sistemas.

Com ele a equipe cadastra famílias, registra cada entrega de cesta com os alimentos que a compõem (com baixa automática no estoque), registra a entrada de doações e gera o relatório mensal.

## Tecnologias

- Frontend: HTML, CSS e JavaScript com [Vite+](https://viteplus.dev/)
- API: [Node.js](https://nodejs.org/) 20 ou superior + [Express](https://expressjs.com/)
- Banco: MySQL 8.0.13+ (ou MariaDB 10.2+), acessado com `mysql2`
- Login: JWT (`jsonwebtoken`) e senhas com hash bcrypt (`bcryptjs`)

## Como rodar

1. Clone o repositório e instale as dependências:

   ```bash
   git clone https://github.com/Luizstack/GestorDoa.git
   cd GestorDoa
   npm install
   ```

2. Crie o banco e os dados de demonstração. No MySQL Workbench, abra e execute `database/schema.sql` e depois `database/seed.sql`. Pelo cliente `mysql`:

   ```sql
   SOURCE database/schema.sql;
   SOURCE database/seed.sql;
   ```

   O `schema.sql` recria o banco do zero, então rode os dois de novo sempre que quiser voltar aos dados iniciais.

3. Crie o `.env` a partir do modelo e preencha `DB_PASSWORD` (senha do root do MySQL) e `JWT_SECRET` (qualquer texto longo e aleatório):

   ```bash
   cp .env.example .env
   ```

   No Windows (PowerShell): `Copy-Item .env.example .env`

4. Em um terminal, inicie a API (porta 3000):

   ```bash
   npm run api
   ```

5. Em outro terminal, inicie o front-end (porta 5173):

   ```bash
   npm run dev
   ```

6. Abra <http://localhost:5173> e entre com um usuário de demonstração.

## Usuários de demonstração

| Perfil      | E-mail                          | Senha          |
| ----------- | ------------------------------- | -------------- |
| Coordenação | `coordenador@mesasolidaria.org` | `gestordoa123` |
| Voluntário  | `voluntario@mesasolidaria.org`  | `gestordoa123` |

A coordenação pode tudo. O voluntário registra entregas e entradas de alimentos, mas não cadastra famílias nem alimentos, não cancela entregas e não vê o relatório.

## Funcionalidades

- Login e Sair; todas as rotas da API, exceto login e health, exigem token (401 sem token)
- Famílias: listagem com busca por nome ou telefone, cadastro e edição (coordenação), telefone único
- Entregas: registro de cesta com vários alimentos, baixa automática no estoque, aviso quando a família já recebeu cesta no mês (só a coordenação pode registrar outra), filtro por período e status, cancelamento com devolução ao estoque (coordenação)
- Alimentos: estoque com alerta de estoque mínimo, entrada de doações, cadastro de alimentos (coordenação)
- Relatório mensal (coordenação): cestas, famílias, pessoas, itens e alimentos por tipo

## Rotas da API

| Método | Rota                         | Quem        | O que faz                                       |
| ------ | ---------------------------- | ----------- | ----------------------------------------------- |
| GET    | `/api/health`                | público     | Status da API                                   |
| POST   | `/api/auth/login`            | público     | Login; devolve o token JWT                      |
| GET    | `/api/familias`              | logado      | Lista famílias (`busca`, `status`, `pagina`)    |
| GET    | `/api/familias/:id`          | logado      | Uma família                                     |
| POST   | `/api/familias`              | coordenação | Cadastra família                                |
| PUT    | `/api/familias/:id`          | coordenação | Edita família (inclusive ativar/inativar)       |
| GET    | `/api/alimentos`             | logado      | Estoque (`busca`, `tipo`)                       |
| GET    | `/api/alimentos/tipos`       | logado      | Tipos de alimento                               |
| POST   | `/api/alimentos`             | coordenação | Cadastra alimento                               |
| POST   | `/api/alimentos/:id/entrada` | logado      | Soma uma doação recebida ao estoque             |
| GET    | `/api/entregas`              | logado      | Lista entregas (`de`, `ate`, `status`) e resumo |
| GET    | `/api/entregas/verificar`    | logado      | Diz se a família já recebeu cesta no mês        |
| GET    | `/api/entregas/:id`          | logado      | Entrega com os alimentos da cesta               |
| POST   | `/api/entregas`              | logado      | Registra entrega e dá baixa no estoque          |
| PATCH  | `/api/entregas/:id/cancelar` | coordenação | Cancela e devolve os alimentos ao estoque       |
| GET    | `/api/relatorios/mensal`     | coordenação | Relatório do mês (`mes`, `ano`)                 |

## Estrutura

```
GestorDoa/
├── database/
│   ├── schema.sql        # Cria o banco gestordoa e as 6 tabelas
│   └── seed.sql          # Usuários de demonstração e dados de exemplo
├── server/
│   ├── index.js          # API Express: rotas, proteção por token e erros
│   ├── db.js             # Conexão com o MySQL
│   ├── auth.js           # Verificação do token e do perfil
│   ├── validacao.js      # Validação dos dados recebidos
│   └── routes/           # auth, familias, alimentos, entregas, relatorios
├── src/
│   ├── main.js           # Rotas das telas e menu
│   ├── api.js            # Chamadas à API e sessão
│   ├── ui.js             # Formatação e mensagens
│   ├── pages/            # Telas: login, famílias, entregas, alimentos, relatório
│   └── style.css
├── vite.config.ts        # Vite+ com proxy /api -> http://localhost:3000
└── .env.example          # Modelo das variáveis de ambiente
```

## Variáveis de ambiente

| Variável         | Descrição                             | Padrão      |
| ---------------- | ------------------------------------- | ----------- |
| `PORT`           | Porta da API                          | `3000`      |
| `DB_HOST`        | Endereço do MySQL                     | `127.0.0.1` |
| `DB_PORT`        | Porta do MySQL                        | `3306`      |
| `DB_USER`        | Usuário do MySQL                      | `root`      |
| `DB_PASSWORD`    | Senha do MySQL                        | (vazio)     |
| `DB_NAME`        | Nome do banco                         | `gestordoa` |
| `JWT_SECRET`     | Segredo que assina os tokens de login | obrigatório |
| `JWT_EXPIRES_IN` | Validade do token                     | `8h`        |

O arquivo `.env` não é versionado (está no `.gitignore`).
