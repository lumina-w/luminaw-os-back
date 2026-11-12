export const products = {
  meta: {
    title: 'Productos',
    description: 'TerraCore y OKroot, los dos productos de Lúmina W: qué hacen, para quién son y dónde conocerlos.',
  },
  kicker: 'Productos',
  heading: 'Lo que construimos en',
  headingEm: 'Lúmina W',
  sub: 'Dos productos: TerraCore para el agro y OKroot para la nutrición personalizada. Aquí ves qué hace cada uno y puedes ir a su sitio.',
  imageAlt: 'Vista de {name}',
  chipsAria: 'Características de {name}',
  newTab: '(abre en una pestaña nueva)',
  moreBefore: '¿Quieres saber cómo los construimos? Lee lo que escribimos sobre',
  moreLink: 'producto',
  moreAfter: '.',
  items: {
    terracore: {
      image: '/images/products/terracore.webp',
      tagline: 'Controla producción, costos y animales en un solo lugar.',
      description:
        'Deja de depender de Excel y empieza a tomar decisiones con datos reales. Diseñado para medianas empresas del sector agropecuario y agroindustrial.',
      featsHead: 'Módulos',
      feats: [
        'Control de animales',
        'Producción en tiempo real',
        'Control de insumos',
        'Dashboard claro y centralizado',
        'Salud animal',
        'Control básico de costos',
      ],
      chips: ['Funciona offline · sync automático', 'Multi-usuario y multi-rol', 'En español, para el campo', 'Alertas activas'],
      cta: 'Conocer TerraCore',
    },
    okroot: {
      image: '/images/products/okroot.webp',
      tagline: 'Nutrición personalizada para condiciones específicas.',
      description:
        'App que escanea etiquetas y da un veredicto inmediato según tu perfil: celiaquía, diabetes, intolerancia a la lactosa. Funciona offline, sin registro obligatorio.',
      featsHead: 'Funcionalidades',
      feats: [
        'Escaneo de etiquetas con veredicto al instante',
        'Diario alimentario que funciona offline',
        'Recetas que sí puedes comer',
        'Seguimiento e insights semanales',
      ],
      chips: ['Funciona offline', 'Sin registro obligatorio', 'Para celiaquía, diabetes, lactosa'],
      cta: 'Conocer OKroot',
    },
  },
};
