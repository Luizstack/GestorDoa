-- =====================================================================
-- GestorDoa · seed.sql
-- Dados de demonstração. Rode DEPOIS do schema.sql (ele recria o banco
-- vazio, então a ordem schema -> seed pode ser repetida à vontade).
--
-- Usuários de demonstração (senha dos dois: gestordoa123)
--   coordenador@mesasolidaria.org  -> perfil coordenador (acesso total)
--   voluntario@mesasolidaria.org   -> perfil voluntário
-- =====================================================================

SET NAMES utf8mb4;
USE gestordoa;

-- Senha gestordoa123 criptografada com bcrypt
INSERT INTO usuario (nome, email, senha_hash, perfil) VALUES
  ('Ana Souza',   'coordenador@mesasolidaria.org', '$2b$10$6QVpZ1TeUNl2oXaHTSbf1uVKshVr9aNuNiInmvMgiNR1S5Y3OpHoy', 'coordenador'),
  ('Carlos Lima', 'voluntario@mesasolidaria.org',  '$2b$10$6QVpZ1TeUNl2oXaHTSbf1uVKshVr9aNuNiInmvMgiNR1S5Y3OpHoy', 'voluntario');

INSERT INTO tipo_alimento (nome, descricao) VALUES
  ('Grãos',      'Arroz, feijão e outros grãos'),
  ('Massas',     'Macarrão e farinhas'),
  ('Óleos',      'Óleo de cozinha'),
  ('Laticínios', 'Leite em pó e derivados'),
  ('Enlatados',  'Sardinha, milho, extrato de tomate'),
  ('Higiene',    'Sabonete, creme dental, papel higiênico');

-- Estoque atual (já descontadas as entregas registradas abaixo)
INSERT INTO alimento (id_tipo, nome, unidade, quantidade_estoque, estoque_minimo) VALUES
  (1, 'Arroz',              'kg',  320, 100),
  (1, 'Feijão',             'kg',  140,  60),
  (2, 'Macarrão',           'pct',  90,  40),
  (2, 'Farinha de mandioca','kg',   35,  20),
  (3, 'Óleo de soja',       'l',    45,  30),
  (4, 'Leite em pó',        'pct',   8,  40),
  (5, 'Sardinha',           'un',   22,  50),
  (5, 'Extrato de tomate',  'un',   60,  30),
  (6, 'Sabonete',           'un',   75,  40),
  (6, 'Creme dental',       'un',   38,  30);

INSERT INTO familia (nome_responsavel, telefone, bairro, qtd_pessoas, data_cadastro, ativo) VALUES
  ('Maria Aparecida Santos', '11987654321', 'Itaquera',          5, '2026-08-04', TRUE),
  ('José Carlos Moreira',    '11991234567', 'Guaianases',        3, '2026-08-11', TRUE),
  ('Ana Paula Ribeiro',      '11999887766', 'Cidade Tiradentes', 6, '2026-09-02', TRUE),
  ('Francisca Lima',         '11995551234', 'Itaquera',          2, '2026-09-15', FALSE),
  ('Roberto Alves',          '11994443322', 'José Bonifácio',    4, '2026-10-06', TRUE),
  ('Lúcia Ferreira',         '11993332211', 'Itaquera',          4, '2026-10-20', TRUE),
  ('Sebastião Rocha',        '11992221100', 'Guaianases',        7, '2026-11-03', TRUE),
  ('Débora Nascimento',      '11990009988', 'Cidade Tiradentes', 3, '2026-11-10', TRUE);

-- Entregas de novembro e dezembro de 2026 (id_usuario 1 = Ana, 2 = Carlos)
INSERT INTO entrega (id_familia, id_usuario, data_entrega, status, observacao) VALUES
  (1, 2, '2026-11-04', 'entregue',  NULL),
  (2, 2, '2026-11-04', 'entregue',  NULL),
  (3, 1, '2026-11-11', 'entregue',  'Retirada pela filha'),
  (5, 2, '2026-11-18', 'entregue',  NULL),
  (6, 2, '2026-11-18', 'cancelada', 'Família não compareceu'),
  (7, 1, '2026-11-25', 'entregue',  NULL),
  (1, 2, '2026-12-02', 'entregue',  NULL),
  (3, 2, '2026-12-09', 'entregue',  NULL);

INSERT INTO entrega_alimento (id_entrega, id_alimento, quantidade) VALUES
  (1, 1, 5), (1, 2, 2), (1, 5, 1), (1, 6, 2), (1, 9, 2),
  (2, 1, 5), (2, 2, 2), (2, 3, 2), (2, 7, 3),
  (3, 1, 5), (3, 2, 2), (3, 5, 1), (3, 6, 2), (3, 10, 2),
  (4, 1, 5), (4, 2, 2), (4, 3, 2), (4, 8, 2),
  (5, 1, 5), (5, 2, 2),
  (6, 1, 5), (6, 2, 2), (6, 4, 2), (6, 5, 1), (6, 6, 2), (6, 9, 2),
  (7, 1, 5), (7, 2, 2), (7, 5, 1), (7, 9, 2),
  (8, 1, 5), (8, 2, 2), (8, 3, 2), (8, 7, 2);
