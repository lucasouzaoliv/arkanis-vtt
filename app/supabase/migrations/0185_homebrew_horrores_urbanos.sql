-- Homebrew: Suplemento Horrores Urbanos (Grimório Paranormal), novos equipamentos gerais.
-- 16 itens, 11 com imagem. Aparecem no filtro Homebrew da janela de equipamentos.
-- Imagens: servidas pelo proprio app em /conteudo/horrores-urbanos/itens/ (pasta public do front).
-- Texto copiado do PDF. Os glifos de dado viraram d4/d6/d8/d10/d20 e os de elemento
-- (Sangue, Morte, Conhecimento, Energia) ficaram so com o nome.

insert into sources (slug, name, sort_order)
values ('homebrew_horrores_urbanos', 'Horrores Urbanos (Grimório Paranormal)', 100)
on conflict (slug) do nothing;

insert into equipment_items (source_id, type, name, category, spaces, description, stats, image_url)
select (select id from sources where slug = 'homebrew_horrores_urbanos'), v.type::equipment_type, v.name, v.category::item_category, v.spaces, v.description, v.stats::jsonb, v.image_url
from (values

-- ===================== Equipamentos de Emergência =====================

('arma', 'Machado de Bombeiro', 'I', 2,
 'Um machado de lâmina vermelha. Você pode sacar o machado como uma ação livre. Além disso, pode escolher empunhá-lo com apenas uma mão (dano 2d4) ou com as duas mãos (dano 2d6). Além disso, quando usa o machado de emergência em uma manobra bem-sucedida para quebrar um objeto, role mais um dado de dano adicional do mesmo tipo de acordo com a empunhadura',
 '{"dano":"2d4","critico":"19","natureza":"corpo_a_corpo","tipo_dano":"C","empunhadura":"uma_mao","proficiencia":"taticas"}',
 '/conteudo/horrores-urbanos/itens/machado-de-bombeiro.webp'),

('geral', 'Adrenalina Auto Injetável', 'I', 1,
 E'Medicamento. Também conhecido como epinefrina, essa versão sintetizada em laboratório é admnistrada em diversos casos. Você pode gastar uma ação padrão e a adrenalina para aplicá-la em você ou em um animal ou pessoal adjacente. A adrenalina remove a condição sangrando, inconsciente e morrendo (exceto por dano massivo). Além disso, fornece até o fim da cena +1d4 em testes baseados em Agilidade, Força e Vigor a cada nova aplicação de adrenalina durante uma mesma cena, o dado do bônus aumenta em uma categoria (de d4 para d6, de d6 até d8).\n\nO excesso de adrenalina pode acarretar em uma sobrecarga no sistema de uma pessoa, por isso, cada ser pode receber uma quantidade de aplicação de adrenalina igual o seu Vigor (minímo de 1). Se exceder esse limite, ao invés do normal, a adrenalina causa uma penalidade de –2d20 em todos os testes até o fim da cena. A penalidade é acumulativa para cada dose além do limite. Caso receba 3 aplicações acima do limite, o personagem entra em morrendo.\n\nDevido a sua anatomia aberrante ou pela falta dela, criaturas não são afetadas por medicamentos como adrenalina e sedativos.',
 '{}', '/conteudo/horrores-urbanos/itens/adrenalina-auto-injetavel.webp'),

('geral', 'Sedativo', 'II', 1,
 E'Medicamento. Um medicamento capaz de desacelerar a atividade cerebral. Você pode gastar uma ação padrão e esse item para injetar o sedativo em você ou em um ser voluntário adjacente. Se for aplicar em um ser hostil, você deve ser bem-sucedido em um ataque desarmado. O alvo deve realizar um teste de Fortitude (DT 25). Caso passe, o alvo sofre –2d20 em todos os testes e fica lento por 1d4 +2 rodadas. Caso falhe, o alvo fica inconsciente até o fim da cena. Um ser inconsciente pelo efeito do sedativo só pode ser despertado antes do término de sua duração por meio de uma dose de adrenalina. Caso receba uma nova dose de sedativo enquanto estiver inconsciente, falha automaticamente no teste de resistência e a duração do efeito é prolongada em 1 cena.\n\nDevido a sua anatomia aberrante ou pela falta dela, criaturas não são afetadas por medicamentos como adrenalina e sedativos.',
 '{}', null),

('geral', 'Kit de Reanimação', 'III', 2,
 'Item Operacional. Uma maleta contendo equipamentos para o atendimento de pessoas em estado crítico. Enquanto estiver empunhando o kit, você pode gastar uma ação completa para utilizá-lo em um ser morrendo ou que tenha morrido há no máximo 1 rodada, exceto se tenha sido por dano massivo. Esse item conta como um kit de medicina e fornece +5 em testes de Medicina. Se for bem-sucedido, além do normal, o alvo encerra todas as outras condições que estiver sofrendo e recupera +5 PV para cada 2 pontos pelos quais o resultado do teste ultrapassou a DT. Um mesmo personagem só pode ser beneficiado pelo kit de reanimação uma vez por dia. A critério do mestre, esse item não pode reverter mortes decorrentes de ferimentos como decapitação ou outras lesões extremas.',
 '{}', null),

('geral', 'Traje de Bombeiro', 'II', 5,
 'Item Operacional. Uma vestimenta completa, desenvolvida para suportar altas temperaturas durante operações de combate a incêndios e resgate. O traje de bombeiro fornece resistência a dano de fogo 10, resistência 2 a dano químico e +5 em testes de Fortitude contra efeitos provocados por calor, fumaça ou vapor. Além disso, enquanto estiver utilizando o traje, você é imune à condição em chamas. O traje ocupa o espaço de uma vestimenta, e vesti-lo ou removê-lo exige uma ação completa.',
 '{"resistencia":{"Fogo":10,"Químico":2}}', '/conteudo/horrores-urbanos/itens/traje-de-bombeiro.webp'),

-- ===================== Equipamentos Antiparanormais =====================

('arma', 'Lâmina Corta-Serra', 'III', 2,
 E'Nomeada como "lâmina corta-serra", esse equipamento consiste em uma espada de duas mãos altamente modificado, tendo no lugar do fio de sua lâmina um conjunto enfileirado de serras e micro lâminas capazes de vibrar em alta frequência, enquanto um reservatório contendo um cilindro com lodo fica localizado próximo a sua guarda. Ela fornece +2 em testes de ataque e seu dano ignora resistência a dano de corte. Ao ser bem-sucedido em um ataque, você pode gastar 2 PE para cravar a lâmina corta-serra no alvo, aumentando o dano de corte em +2 dados. Além disso, ao acertar um ataque contra uma criatura de Sangue, você pode gastar uma ação de movimento e liberar 1 das doses armazenadas na guarda da arma para injetar Lodo Preto em seu corpo. Se fizer isso, a criatura sofre 2d6 pontos de dano de Morte no início de cada um de seus turnos até o fim da cena. Para cada dose adicional liberada no mesmo alvo, esse dano aumenta em +1d6 pontos de dano de Morte.\n\nSuperaquecimento. Após injetar Lodo em uma criatura, parte do Lodo fica na lâmina da arma, reagindo com o calor gerado pelo atrito constante das serras vibrando. A partir desse momento e até o fim da cena, sempre que você gastar 2 PE para cravá-la em um alvo, ela possui uma chance de 20% (resultado 1 a 2 em 1d10) de superaquecer. Caso ela superaqueça, ela fica incandescente e se incendea, passando a causar +1d6 pontos de dano de fogo até o fim da cena. Além disso, passa a iluminar uma área de 3m ao seu redor.\n\nItem Antiparanormal. Equipamentos antiparanormal foram projetados e desenvolvidos ao longo de décadas por cientistas, engenheiros, ocultistas e diversos agentes que reuniram seus conhecimentos e esforços para criar ferramentas que pudessem ser mais eficazes no combate contra o Outro Lado e seus perigos. Cada equipamento antiparanormal é o resultado da união de tecnologia de ponta com práticas ritualísticas.\n\nDevido à sua complexidade, equipamentos Antiparanormais não são produzidos em larga escala, e cada um deles é desenvolvido tendo uma função em mente. Esses itens demandam um custo elevado para a sua fabricação, testes, manutenção e em alguns casos o seu armazenamento. Por isso, só podem ser requisitados por personagens de patente Agente Especial ou superior, e somente um pode ser designado para cada agente por vez.',
 '{"dano":"2d6","critico":"x3","natureza":"corpo_a_corpo","tipo_dano":"C","empunhadura":"duas_maos","proficiencia":"taticas"}',
 '/conteudo/horrores-urbanos/itens/lamina-corta-serra.webp'),

('paranormal', 'Cilindro com Lodo', 'II', 1,
 'Um cilindro contendo em seu interior 3 doses de Lodo endurecido. O cilindro pode ser utilizado para recarregar as doses de Lodo da lâmina corta-serra. Alternativamente, você pode gastar uma ação padrão e esse item para arremessá-lo em um ponto em alcance curto. Se fizer isso, o cilindo quebra e o Lodo se espalha por uma área de 3m a partir do ponto de impacto, causando 6d6 pontos de dano de Morte em todos os seres na área',
 '{}', null),

('arma', 'Fuzil “Lança Raio”', 'II', 2,
 E'Inspirado no funcionamento dos tasers, esse equipamento antiparanormal consiste em um fuzil modificado para lançar dardos condutores, que ao atingirem uma supefície em alta velocidade, liberam uma poderosa descarga elétrica. O fuzil “lança raio” fornece +2 em testes de ataque. Além disso, ao ser bem-sucedido em um teste de ataque contra uma Criatura de Morte, a descarga elétrica solidifica parte do Lodo presente em seu corpo, a deixando Petrificada por 1 rodada (Fortitude DT Agi +5 muda para Solidificada). Quando adquirido, o fuzil “Lança-Raio” vem com dois pacotes de munição.\n\nMunição. Dardos “Lança-Raio” | Capacidade de Armazenamento. 4 balas.\n\nSolidificado (nova condição). Uma criatura de Morte com essa condição tem parte do Lodo que compõe o seu corpo endurecido. O deslocamento da criatura reduz em –3m e ela sofre –2d20 em todos os testes.\n\nItem Antiparanormal. Equipamentos antiparanormal foram projetados e desenvolvidos ao longo de décadas por cientistas, engenheiros, ocultistas e diversos agentes que reuniram seus conhecimentos e esforços para criar ferramentas que pudessem ser mais eficazes no combate contra o Outro Lado e seus perigos. Cada equipamento antiparanormal é o resultado da união de tecnologia de ponta com práticas ritualísticas.\n\nDevido à sua complexidade, equipamentos Antiparanormais não são produzidos em larga escala, e cada um deles é desenvolvido tendo uma função em mente. Esses itens demandam um custo elevado para a sua fabricação, testes, manutenção e em alguns casos o seu armazenamento. Por isso, só podem ser requisitados por personagens de patente Agente Especial ou superior, e somente um pode ser designado para cada agente por vez.',
 '{"dano":"4d10","alcance":"medio","critico":"x2","natureza":"fogo","tipo_dano":"eletricidade","empunhadura":"duas_maos","proficiencia":"taticas","tipo_municao":"Dardos “Lança Raio”"}',
 '/conteudo/horrores-urbanos/itens/fuzil-lanca-raio.webp'),

('municao', 'Dardos “Lança Raio”', 'II', 1,
 'Cada pacote dessa munição vem com 8 dardos.',
 '{}', '/conteudo/horrores-urbanos/itens/dardos-lanca-raio.webp'),

-- ===================== Equipamentos Esotéricos =====================

('paranormal', 'Bolsa de Componentes', 'I', 2,
 'Uma bolsa confeccionada para o armazenamento adequado de tudo que um ocultista precisa para a conjuração de seus rituais. Esse item contem componentens ritualísticos de Sangue, Morte, Conhecimento e Energia o suficiente para uma missão inteira, assim como materiais para o desenhar de símbolos ritualísticos. A bolsa pode ser presa facilamente a cintos, coletes ou outros tipos de vestimendas. Caso esteja utilizando a regra de Conjuração Complexa (SaH, p. 115), a bolsa também tem materiais específicos de uma Entidade para realizar a 1ª etapa da conjuração e fortalecer os efeitos do ritual.',
 '{}', '/conteudo/horrores-urbanos/itens/bolsa-de-componentes.webp'),

('paranormal', 'Grimório de Ocultista', 'III', 1,
 'Apesar do nome, esse item pode ser encontrado no formato de um caderno de anotações, livro, tablet ou qualquer outro material capaz de armazenar informações. Esses itens, reúnem práticas e conhecimentos de outros ocultistas, sendo itens de extrema importância para a organização. Caso seja da classe Ocultista, você pode gastar uma ação de interlúdio para estudar o conteúdo. Ao fazer isso, Escolha uma trilha de Ocultista diferente da sua e receba o poder de NEX 10% dessa trilha até o início do seu próximo interlúdio. Cada grimório de ocultista só pode ser utilizado uma única vez por missão, sendo necessário outro exemplar para se beneficiar de seu efeito novamente.',
 '{}', '/conteudo/horrores-urbanos/itens/grimorio-de-ocultista.webp'),

('paranormal', 'Catalisadores Ritualísticos de (elemento)', 'I', 0.5,
 E'Agilizador. A ação necessária para conjurar o ritual diminui em uma categoria (de 1 rodada para completa, de completa para padrão, de padrão para movimento).\n\nDuplicador. A quantidade de alvos que o ritual afeta é dobrado. Os efeitos são aplicados de forma independente a cada alvo. Em rituais com efeito em área, a área é dobrada.\n\nInevitável. Se o ritual possuir teste de resistência “anula”, ser bem-sucedido no teste de resistência passa a apenas reduzir os seus efeitos a metade.\n\nCatalisadores Ritualísticos Especiais. Catalisadores ritualísticos especiais, assim com o nome indica, são semelhantes aos catalisadores ritualísticos normais, mas são atributos a um dos Elementos do Outro Lado. Um catalisador ritualístico especial pode ser utilizado em conjunto com outros catalisadores ritualísticos, permitindo combinar seus efeitos durante a conjuração de um ritual, além de possuir suas próprias especificações, como quantidade de uso, limites e etc. Entretanto, não podem ser improvisados e nem fabricados em campo. É preciso adquirí-los como equipamentos iniciais ou encontrar em missões.',
 '{}', null),

('paranormal', 'Gota Carmesim', 'IV', 0.5,
 'Um frasco de aparência peculiar contendo sangue corrompido pelo Outro Lado. Você pode gastar uma ação de movimento para beber o conteúdo do frasco, sendo tomado por uma sensação inquietante de algo agora está se movendo sob a sua pele e se mesclando a sua carne e seus olhos são tomados por sangue, causando –2d20 em testes que dependam da visão (pela duração do efeito). Até o fim da cena, você passa a não precisar de componentes ritualísticos de Sangue para conjurar esses rituais e, caso já tenha afinidade com essa entidade, o custo dos seus rituais de Sangue é reduzido em –1 PE. Por fim, sempre que conjurar um ritual de Sangue, você pode permitir que a entidade devore seu próprio sangue, gastando PV para fazer o ritual sangrar. Para cada 1 PV (limitado pelo seu Vigor +1 para cada poder Paranormal de Sangue que você possuir) que escolher perder dessa forma, você pode aumentar em +1 qualquer bônus fornecido pelo ritual ou aumentar em +1 dado do mesmo tipo o dano causado por ele. PV perdidos dessa forma só podem ser recuperados em cenas de Interlúdio. Ao fim da cena, o sangue presente em seus olhos se esvai através de lagrimas, enquanto você vomita uma grande quantidade de sangue, que o deixa enfraquecida. Você fica debilitado e vulnerável a dano de corte pelo resto do dia. Além disso, a gota carmesim possui material o suficiente para 3 usos.',
 '{}', '/conteudo/horrores-urbanos/itens/gota-carmesim.webp'),

('paranormal', 'Esquife de Lodo', 'III', 0.5,
 'Um frasco de vidro escuro detalhado com espirais, usado para armazenar Lodo Preto da Morte mesclado com tinta comum. Ao conjurar um ritual de Morte com duração instantânea, você pode, como parte de sua execução, usar a tinta do esquife de Lodo para desenhar o seu símbolo. Se fizer isso, sua mente é tomada pela espiral, que visando drenar sua energia potencial, faz com que o momento da conjuração se repita. Até o fim da cena, no início de cada um de seus turnos, você pode repetir os efeitos do ritual sem precisar conjurá-lo novamente, perdendo –1 SAN a cada repetição. Por exemplo, ao conjurar Cicatrização utilizando o esquife de Lodo, o efeito do ritual se repete no início de cada um de seus turnos, permitindo que você escolha um novo ou o mesmo ser como alvo a cada repetição. Você só pode ter um ritual afetado pelo do esquife de Lodo por vez. O Esquife de Lodo possui tinta para 4 usos.',
 '{}', '/conteudo/horrores-urbanos/itens/esquife-de-lodo.webp'),

('paranormal', 'Vela do Desespero', 'III', 0.5,
 'Essa vela foi criada em um processo nada convencional: unindo cera comum e com uma pequena fração de cera cadavérica obtida de pessoas com um alto nível de exposição ao Conhecimento. Durante um interlúdio, você pode gastar uma ação para conjurar um ritual de Conhecimento de alcance pessoal ou que tenha como duração cena, utilizando a vela como catalisador. Ao fazer isso, a vela se acende e o efeito do ritual permanece ativo enquanto ela continuar queimando, em vez de terminar em sua duração normal. No fim de cada dia que o ritual permanecer ativo dessa forma, role 1d6; em um resultado máximo (6), uma das 4 cordas é queimada pela chama. Caso todas as cordas sejam queimadas, a vela do desespero é totalmente consumida e é encerrado. Se sua chama for apagada por qualquer motivo, uma das cordas queima automaticamente. As cordas não podem ser substituídas por outras. Além disso, depois de acesa, a vela do desespero pode permanecer a qualquer distância de você.',
 '{}', '/conteudo/horrores-urbanos/itens/vela-do-desespero.webp'),

('paranormal', 'Carretel Espectral', 'II', 0.5,
 'Um carretel de fio de cobre que foi responsável por inúmeras situações caóticas. Sempre que conjurar um ritual de Energia diferente, o carretel acumula 1 carga caótica. Você pode gastar cargas caóticas no lugar de PE (1 carga caótica igual à 2 PE) para o uso de quaisquer habilidades, podendo passar o limite de PE. Entretanto, sempre que fizer isso, você sofre penalidade em um teste realizado até o fim da missão, à escolha do mestre, igual à quantidade de cargas gastas. Você acumular diversas penalidades dessa forma.',
 '{}', '/conteudo/horrores-urbanos/itens/carretel-espectral.webp')

) as v(type, name, category, spaces, description, stats, image_url)
where not exists (
  select 1 from equipment_items e
  where e.source_id = (select id from sources where slug = 'homebrew_horrores_urbanos') and e.name = v.name
);
