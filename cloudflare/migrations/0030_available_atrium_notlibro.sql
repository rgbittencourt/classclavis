-- ClassAtrium e ClassNotlibro ja estao disponiveis; remove rotulos de piloto obsoletos.
UPDATE applications
SET status='active',version='0.16.2',
    description='Portal de entrada que apresenta somente as ferramentas autorizadas.',
    icon_url='https://rgbittencourt.github.io/classatrium/svg/classatrium-icone-app.svg',
    manual_url='https://github.com/rgbittencourt/classatrium#readme',updated_at=datetime('now')
WHERE slug='classatrium';

UPDATE applications
SET status='active',version='0.12.2',updated_at=datetime('now')
WHERE slug='classnotlibro';

UPDATE applications SET version='0.31.2',updated_at=datetime('now') WHERE slug='classclavis';
