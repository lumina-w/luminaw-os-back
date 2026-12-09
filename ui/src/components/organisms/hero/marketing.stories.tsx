import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Badge } from '@/components/atoms/badge/badge';
import { Button } from '@/components/atoms/button/button';
import { Price } from '@/components/atoms/price/price';
import { Text } from '@/components/atoms/text/text';
import { Figure } from '@/components/molecules/figure/figure';
import { SegmentedFilter } from '@/components/molecules/segmented-filter/segmented-filter';
import { Stat } from '@/components/molecules/stat/stat';
import { Modes } from '@/components/story-kit';
import { Agenda } from '@/components/organisms/agenda/agenda';
import { CaseStudy } from '@/components/organisms/case-study/case-study';
import { FaqSection } from '@/components/organisms/faq-section/faq-section';
import { FeatureGrid } from '@/components/organisms/feature-grid/feature-grid';
import { Hero } from '@/components/organisms/hero/hero';
import { ProcessSteps } from '@/components/organisms/landing/process-steps';
import { Statement } from '@/components/organisms/landing/statement';
import { Pricing } from '@/components/organisms/pricing/pricing';
import {
  ProcessGuide,
  type ProcessGuideStep,
} from '@/components/organisms/process-guide/process-guide';
import { ProductFeature } from '@/components/organisms/product-feature/product-feature';
import { ProjectGrid } from '@/components/organisms/project-grid/project-grid';
import logo from '@/assets/brands/wavival/logo.webp';

const meta = { title: 'Organisms/Marketing', component: Hero } satisfies Meta<typeof Hero>;
export default meta;
type Story = StoryObj;

const image = { src: logo, alt: 'Captura de ejemplo' };
const actions = (
  <>
    <Button icon="calendar-blank" href="#agenda">
      Agendar una llamada
    </Button>
    <Button variant="secondary" icon="briefcase" href="#work">
      Ver proyectos
    </Button>
  </>
);

/** With a visual it splits in two columns; without one it can sit centred. */
export const Heroes: Story = {
  render: () => (
    <Modes stacked>
      <Hero
        eyebrow="Backend y AppSec"
        title="APIs seguras para productos que crecen"
        description="Diseño y construyo backends que pasan una auditoría y siguen siendo fáciles de cambiar."
        actions={actions}
        media={<Figure src={logo} alt="Retrato" ratio="4/5" accentBar />}
        proof={
          <div style={{ display: 'flex', gap: 'var(--w-space-8)', flexWrap: 'wrap' }}>
            <Stat value="12" label="Productos en producción" size="sm" />
            <Stat value="0" label="Incidentes críticos" size="sm" />
          </div>
        }
      />
      <Hero
        align="center"
        title="El sistema operativo de tu empresa"
        description="Clientes, ventas, proyectos y agentes en un solo lugar."
        actions={actions}
      />
    </Modes>
  ),
};

/** Services, benefits, pains and why us share one grid, with or without cards. */
export const Features: Story = {
  render: () => (
    <Modes stacked>
      <FeatureGrid
        index={1}
        eyebrow="Servicios"
        title="Lo que hago"
        variant="cards"
        items={[
          {
            id: 'api',
            icon: 'cpu',
            title: 'Backend a medida',
            href: '#api',
            description: 'APIs en Django o Node con pruebas y despliegue continuo.',
            points: ['Arquitectura y modelo de datos', 'Pruebas automáticas', 'CI/CD'],
            meta: (
              <Text variant="caption" tone="secondary">
                Desde 4 semanas
              </Text>
            ),
          },
          {
            id: 'sec',
            icon: 'shield-check',
            title: 'Auditoría AppSec',
            href: '#sec',
            description: 'Revisión de código y pruebas de la aplicación con un informe accionable.',
            points: ['OWASP ASVS', 'Informe con prioridades'],
          },
          {
            id: 'mvp',
            icon: 'rocket',
            title: 'MVP en producción',
            href: '#mvp',
            description: 'De la idea a un producto que cobra, en semanas.',
          },
        ]}
      />
      <FeatureGrid
        tone="danger"
        title="El problema"
        columns={2}
        items={[
          {
            id: '1',
            icon: 'warning',
            title: 'Datos en hojas sueltas',
            description: 'Nadie sabe cuál es la versión buena.',
          },
          {
            id: '2',
            icon: 'clock',
            title: 'Seguimientos olvidados',
            description: 'Los clientes se enfrían esperando respuesta.',
          },
        ]}
      />
    </Modes>
  ),
};

function PricingDemo() {
  const [period, setPeriod] = useState('month');
  const yearly = period === 'year';
  return (
    <Pricing
      eyebrow="Planes"
      title="Precios claros"
      controls={
        <SegmentedFilter
          label="Periodo de cobro"
          value={period}
          onValueChange={setPeriod}
          options={[
            { value: 'month', label: 'Mensual' },
            { value: 'year', label: 'Anual' },
          ]}
        />
      }
      footnote="Los precios incluyen IVA."
      plans={[
        {
          id: 'start',
          name: 'Inicial',
          description: 'Para equipos pequeños.',
          price: (
            <Price
              amount={yearly ? 4500000 : 450000}
              currency="COP"
              period={yearly ? 'año' : 'mes'}
            />
          ),
          features: ['3 usuarios', 'Soporte por correo'],
          action: (
            <Button variant="secondary" icon="arrow-right" href="#start">
              Empezar
            </Button>
          ),
        },
        {
          id: 'team',
          name: 'Equipo',
          badge: 'Recomendado',
          highlighted: true,
          description: 'Para equipos que venden todos los días.',
          price: (
            <Price
              amount={yearly ? 9000000 : 900000}
              currency="COP"
              period={yearly ? 'año' : 'mes'}
            />
          ),
          priceNote: yearly ? 'Dos meses gratis' : undefined,
          features: ['10 usuarios', 'Automatizaciones', 'Soporte prioritario'],
          action: (
            <Button icon="arrow-right" href="#team">
              Elegir Equipo
            </Button>
          ),
        },
        {
          id: 'company',
          name: 'Empresa',
          description: 'Volumen y acuerdos a medida.',
          price: <Text variant="heading-sm">A medida</Text>,
          features: ['Usuarios ilimitados', 'Acuerdo de nivel de servicio'],
          action: (
            <Button variant="secondary" icon="calendar-blank" href="#sales">
              Hablar con ventas
            </Button>
          ),
        },
      ]}
    />
  );
}

/** Plans side by side, the recommended one marked, with a billing period switch. */
export const Plans: Story = {
  render: () => (
    <Modes stacked>
      <PricingDemo />
    </Modes>
  ),
};

/** One capability beside its visual; `reverse` alternates sections. */
export const ProductFeatures: Story = {
  render: () => (
    <Modes stacked>
      <ProductFeature
        index={2}
        eyebrow="CRM"
        title="Cada seguimiento a tiempo"
        description="La agenda te muestra a quién escribir hoy y qué quedó pendiente."
        points={['Recordatorios por etapa', 'Historial por contacto', 'Plantillas de mensajes']}
        actions={
          <Button variant="secondary" icon="arrow-right" href="#crm">
            Ver el CRM
          </Button>
        }
        media={<Figure src={logo} alt="Agenda de seguimientos" ratio="4/3" />}
      />
      <ProductFeature
        reverse
        title="Ventas con su tasa del día"
        description="Montos en USD y COP con la TRM de cada día."
        media={<Figure src={logo} alt="Ventas" ratio="4/3" />}
      />
    </Modes>
  ),
};

/** A project in numbered sections, with brief, results and an index on wide screens. */
export const Case: Story = {
  render: () => (
    <Modes stacked>
      <CaseStudy
        eyebrow="TerraCore"
        title="Un ERP agrícola que funciona sin conexión"
        summary="Cómo llevamos el registro de campo a fincas sin señal."
        cover={<Figure src={logo} alt="TerraCore" ratio="16/9" />}
        brief={[
          { id: 'role', label: 'Rol', content: 'Backend y AppSec' },
          { id: 'time', label: 'Duración', content: '6 meses' },
          { id: 'stack', label: 'Stack', content: 'Django, PostgreSQL, React' },
        ]}
        resultsTitle="Resultados"
        results={[
          { id: '1', value: '98%', label: 'Registros sincronizados al primer intento' },
          { id: '2', value: '3x', label: 'Más rápido que la hoja de cálculo' },
        ]}
        indexLabel="En este caso"
        sections={[
          {
            id: 'challenge',
            label: 'Reto',
            title: 'Sin señal en el campo',
            content: <Text>Las fincas pasan días sin conexión.</Text>,
          },
          {
            id: 'approach',
            label: 'Enfoque',
            title: 'Cola local y versiones',
            content: <Text>Cada escritura se guarda en el dispositivo.</Text>,
          },
          {
            id: 'tech',
            label: 'Detalle técnico',
            title: 'Conflictos y reintentos',
            content: <Text>Cada registro lleva su versión.</Text>,
          },
        ]}
      />
    </Modes>
  ),
};

/** Projects as image cards; the first one can span the row. */
export const Projects: Story = {
  render: () => (
    <Modes stacked>
      <ProjectGrid
        featuredFirst
        items={[
          {
            id: '1',
            title: 'TerraCore',
            href: '#1',
            image,
            meta: '2026 · ERP agrícola',
            description: 'Registro de campo sin conexión.',
            tags: ['Django', 'React'],
          },
          {
            id: '2',
            title: 'OKroot',
            href: '#2',
            image,
            meta: '2026 · Seguridad',
            tags: ['Node', 'AppSec'],
          },
          {
            id: '3',
            title: 'NullBreach',
            href: '#3',
            image,
            meta: '2025 · Portafolio',
            tags: ['AppSec'],
          },
        ]}
      />
    </Modes>
  ),
};

/** Frequent questions, with a contact aside. */
export const Faq: Story = {
  render: () => (
    <Modes stacked>
      <FaqSection
        eyebrow="Preguntas"
        title="Preguntas frecuentes"
        items={[
          {
            id: '1',
            question: '¿Cuánto tarda un MVP?',
            answer: 'Entre cuatro y ocho semanas.',
            answerText: 'Entre cuatro y ocho semanas.',
          },
          {
            id: '2',
            question: '¿Firmas acuerdo de confidencialidad?',
            answer: 'Sí, antes de ver el código.',
          },
          { id: '3', question: '¿Facturas en pesos?', answer: 'Sí, en COP o USD.' },
        ]}
        aside={
          <div style={{ display: 'grid', gap: 'var(--w-space-3)', justifyItems: 'start' }}>
            <Text variant="heading-sm">¿Otra pregunta?</Text>
            <Button variant="secondary" icon="envelope" href="#contact">
              Escribirnos
            </Button>
          </div>
        }
      />
    </Modes>
  ),
};

/** The sections of a landing page: a statement, the process and why us. */
export const Landing: Story = {
  render: () => (
    <Modes stacked>
      <Statement
        eyebrow="Manifiesto"
        title="El software de una empresa pequeña merece el mismo cuidado que el de un banco."
      >
        <p>Seguridad desde el primer día, no cuando ya hubo un incidente.</p>
      </Statement>
      <Statement
        tone="inverse"
        align="center"
        title="Cada semana sin sistema es una venta perdida."
      />
      <ProcessSteps
        index={3}
        eyebrow="Proceso"
        title="Cómo trabajamos"
        steps={[
          {
            id: '1',
            title: 'Diagnóstico',
            duration: 'Semana 1',
            description: 'Entendemos el problema y el negocio.',
          },
          {
            id: '2',
            title: 'Diseño',
            duration: 'Semana 2',
            description: 'Modelo de datos y flujos.',
          },
          {
            id: '3',
            title: 'Construcción',
            duration: 'Semanas 3 a 6',
            description: 'Entregas cada semana.',
          },
          {
            id: '4',
            title: 'Lanzamiento',
            duration: 'Semana 7',
            description: 'Producción y acompañamiento.',
          },
        ]}
      />
    </Modes>
  ),
};

/** What is due, grouped by day: follow-ups, calls, deliveries. */
export const FollowUpAgenda: Story = {
  render: () => (
    <Modes stacked>
      <Agenda
        label="Seguimientos de la semana"
        days={[
          {
            id: 'today',
            label: 'Hoy',
            items: [
              {
                id: '1',
                time: '09:00',
                title: 'Escribir a Carolina',
                meta: 'WhatsApp · Propuesta enviada',
                tone: 'danger',
                status: <Badge variant="subtle">Vencido</Badge>,
                actions: (
                  <Button variant="tertiary" size="compact">
                    Marcar hecho
                  </Button>
                ),
              },
              { id: '2', time: '15:30', title: 'Llamada con Andrés', meta: 'Demo', tone: 'info' },
            ],
          },
          { id: 'tomorrow', label: 'Mañana', items: [], empty: 'Sin seguimientos.' },
        ]}
      />
    </Modes>
  ),
};

function GuideDemo() {
  const [steps, setSteps] = useState<ProcessGuideStep[]>([
    {
      id: '1',
      name: 'Enviar la propuesta',
      title: 'Enviar la propuesta',
      done: true,
      meta: 'Comercial',
    },
    {
      id: '2',
      name: 'Firmar el contrato',
      title: 'Firmar el contrato',
      meta: '1 día',
      content: <Text>Usa la plantilla de contrato y envíala por correo.</Text>,
    },
    {
      id: '3',
      name: 'Crear el proyecto',
      title: 'Crear el proyecto',
      content: <Text>Abre el proyecto en el OS con su backlog inicial.</Text>,
    },
  ]);
  return (
    <ProcessGuide
      title="Incorporar un cliente"
      description="Desde la propuesta aceptada hasta el primer sprint."
      steps={steps}
      progressLabel={(done, total) => `${done} de ${total} hechos`}
      onToggle={(id, done) =>
        setSteps((list) => list.map((step) => (step.id === id ? { ...step, done } : step)))
      }
    />
  );
}

/** A process as a checklist with instructions per step and the progress on top. */
export const Guide: Story = {
  render: () => (
    <Modes stacked>
      <GuideDemo />
    </Modes>
  ),
};
