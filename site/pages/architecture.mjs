import { text } from '../../lib/dataset.mjs';
import { markdown } from '../../lib/html.mjs';
import { page, url } from '../layout.mjs';
import { requirementTable, trace } from '../trace.mjs';

const STAGES = [['Observe', 'A new commit on GitHub is captured with its exact content.'], ['Find the impact', 'The influence graph shows which components the change can reach.'], ['Plan', 'Requirements without valid evidence become work.'], ['Run', 'Builds, tests and checks run in containers.'], ['Evaluate', 'Each requirement is supported, contradicted or open.'], ['Release', 'An accepted commit on main becomes a numbered release.'], ['Deploy', 'The released package is installed on the target.'], ['Verify', 'The engine reads back what is installed and calls the service.']];

export const pipeline = () => `<ol class="pipeline">${STAGES.map(([name, what]) => `<li><strong>${name}</strong><span>${what}</span></li>`).join('')}</ol>`;

export function architecture(link) {
  const [intro, graphs, example, rest] = text('architecture/README.md').split(/<!-- (?:pipeline|graph|requirements) -->/);
  return page({
    path: 'architecture/', title: 'Architecture', description: 'How Galadh gets from a commit to a verified deployment.',
    body: `${markdown(intro, link)}${pipeline()}${markdown(graphs, link)}<div class="breakout">${trace(12)}</div>${markdown(example, link)}${requirementTable(12)}${markdown(rest, link)}<p><a class="button" href="${url('product/')}">See it in the product</a></p>`,
  });
}
