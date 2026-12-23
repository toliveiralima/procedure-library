// Script clássico síncrono para abrir os protótipos diretamente via file://.
(() => {
  const script = document.currentScript;
  const template = document.createElement('template');
  template.innerHTML = `<header class="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm">
      <div class="max-w-[1392px] mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
        <div class="flex items-center gap-gutter-md shrink-0">
          <div class="w-[36px] h-[36px] rounded border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container shrink-0" role="img" aria-label="Espaço reservado para logotipo SVG oficial" title="Espaço reservado para logotipo SVG oficial"></div>
          <div class="flex flex-col">
            <span data-design-text-token="title-lg" class="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface leading-tight">Procedure Library</span>
            <span data-design-text-token="label-sm" class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Acervo Técnico Local</span>
          </div>
        </div>

        <div class="flex-1 min-w-[240px] max-w-xl">
          <label data-component-id="input-field-search" data-component-type="input-field" data-component-variant="search" class="flex flex-col">
            <span data-design-text-token="label-sm" class="font-label text-label-sm sr-only">Buscar na biblioteca</span>
            <div class="relative flex items-center">
              <span class="material-symbols-outlined text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-gutter-md pointer-events-none" aria-hidden="true">search</span>
              <input type="search" placeholder="Buscar por código, equipamento ou etapa..." class="w-full min-h-[44px] pl-[44px] pr-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md">
            </div>
          </label>
        </div>

        <div class="flex flex-wrap items-center gap-gutter-sm">
          <span class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">cloud_off</span>
            <span data-design-text-token="label-sm" class="font-label text-label-sm">Local</span>
          </span>
          <button type="button" aria-label="Idioma atual: Português (BR)" class="inline-flex items-center justify-center min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
            <span data-design-text-token="label-sm" class="font-mono text-label-sm">PT-BR</span>
          </button>
          <button id="theme-toggle" data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="Alternar tema claro e escuro" class="inline-flex items-center justify-center w-[44px] h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:bg-light-surface-container dark:hover:bg-dark-surface-container">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">dark_mode</span>
          </button>
          <a href="../modelos/Modelos.html" data-component-id="button-with-icon" data-component-type="button" data-component-variant="with-icon" class="inline-flex items-center justify-center gap-gutter-sm min-h-[44px] px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span data-design-text-token="label-lg" class="font-label text-label-lg">Novo procedimento</span>
          </a>
        </div>
      </div>
    </header>

    <!-- LINHA 2: Navegação principal -->
    <nav aria-label="Navegação principal" class="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg">
      <div class="max-w-[1392px] mx-auto flex items-center gap-gutter-xs overflow-x-auto">
        <a href="../visao-geral/VisaoGeral.html" class="inline-flex items-center min-h-[44px] px-gutter-md border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          <span data-design-text-token="label-lg" class="font-label text-label-lg">Visão geral</span>
        </a>
        <a href="../biblioteca/Biblioteca.html" class="inline-flex items-center min-h-[44px] px-gutter-md border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          <span data-design-text-token="label-lg" class="font-label text-label-lg">Biblioteca</span>
        </a>
        <a href="../modelos/Modelos.html" class="inline-flex items-center min-h-[44px] px-gutter-md border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          <span data-design-text-token="label-lg" class="font-label text-label-lg">Modelos</span>
        </a>
        <a href="../editor-checklist/EditorChecklist.html" class="inline-flex items-center min-h-[44px] px-gutter-md border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          <span data-design-text-token="label-lg" class="font-label text-label-lg">Editor</span>
        </a>
        <a href="../revisoes/Revisoes.html" class="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          <span data-design-text-token="label-lg" class="font-label text-label-lg">Revisões</span>
          <span class="inline-flex items-center justify-center min-w-[20px] h-[20px] px-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container tabular-nums">
            <span data-design-text-token="label-sm" class="font-label text-label-sm">2</span>
          </span>
        </a>
        <a href="../importacoes/Importacoes.html" class="inline-flex items-center min-h-[44px] px-gutter-md border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          <span data-design-text-token="label-lg" class="font-label text-label-lg">Importações</span>
        </a>
        <a href="../configuracoes/Configuracoes.html" class="inline-flex items-center min-h-[44px] px-gutter-md border-b-2 border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
          <span data-design-text-token="label-lg" class="font-label text-label-lg">Configurações</span>
        </a>
      </div>
    </nav>`;
  const activeClass = 'border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary';
  const current = Array.from(template.content.querySelectorAll('nav a')).find(
    link => link.getAttribute('href').split('/')[1] === script.dataset.page
  );
  if (!current) throw new Error('Página ausente na navegação do protótipo.');
  current.setAttribute('aria-current', 'page');
  current.className = current.className.replace(
    'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant',
    activeClass
  );
  const { searchId, label, placeholder } = script.dataset;
  if (searchId) {
    const input = template.content.querySelector('input[type="search"]');
    input.id = searchId;
    input.placeholder = placeholder;
    template.content.querySelector('.sr-only').textContent = label;
  }
  if (script.hasAttribute('data-open-editor')) {
    template.content.querySelector('a[data-component-id="button-with-icon"]').href = '../editor-checklist/EditorChecklist.html';
  }
  script.replaceWith(template.content);
})();
