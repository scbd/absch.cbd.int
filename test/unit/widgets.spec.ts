// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const source = readFileSync(path.resolve(import.meta.dirname, '../../app/assets/widgets.js'), 'utf8');

const placeholder = (origin: string) =>
    `<div class="scbd-chm-embed" data-url="${origin}/en/share/embed/x?q=1"></div>`;

// Run widgets.js as a classic script element (no eval), as if loaded from `scriptSrc`.
function runWidgets(dom: JSDOM, scriptSrc: string) {
    const { window } = dom;
    Object.defineProperty(window.document, 'currentScript', { value: { src: scriptSrc }, configurable: true });
    const el = window.document.createElement('script');
    el.textContent = source;
    window.document.body.appendChild(el);
}

const ready = (dom: JSDOM) => new Promise<void>(resolve => {
    if (dom.window.document.readyState === 'complete') return resolve();
    dom.window.addEventListener('load', () => setTimeout(resolve, 0));
});

const page = (body: string, url = 'https://example.org/') =>
    new JSDOM(`<body>${body}</body>`, { runScripts: 'dangerously', url });

const frames = (dom: JSDOM) => [...dom.window.document.querySelectorAll('iframe')];

// Deliver a setClientHeight message naming `frame`, as sent by `source` from `origin`.
function resize(dom: JSDOM, frame: HTMLIFrameElement, source: unknown, origin: string) {
    const data = JSON.stringify({ type: 'setClientHeight', iframe: frame.name, height: 900 });
    dom.window.dispatchEvent(new dom.window.MessageEvent('message', { data, origin, source: source as any }));
}

describe('widgets.js', () => {
    it('routes each provider placeholder to its own origin with one message listener', async () => {
        const chm = 'https://chm.cbd.int';
        const absch = 'https://absch.cbd.int';
        const dom = new JSDOM(`<body>${placeholder(chm)}${placeholder(absch)}</body>`, { runScripts: 'dangerously', url: 'https://example.org/' });
        let listeners = 0;
        const add = dom.window.addEventListener.bind(dom.window);
        dom.window.addEventListener = ((type: string, ...rest: any[]) => { if (type === 'message') listeners++; return (add as any)(type, ...rest); }) as any;

        runWidgets(dom, `${chm}/widgets.js`);
        runWidgets(dom, `${absch}/widgets.js`);

        await ready(dom);
        const srcs = [...dom.window.document.querySelectorAll('iframe')].map(f => new URL(f.src).origin);
        expect(srcs).toEqual([chm, absch]);
        expect(listeners).toBe(1);

        // a second execution (article revisit) processes new markup with its own origin
        dom.window.document.body.innerHTML = placeholder(absch);
        runWidgets(dom, `${absch}/widgets.js`);
        await ready(dom);
        expect(new URL(dom.window.document.querySelector('iframe')!.src).origin).toBe(absch);
        expect(listeners).toBe(1);
    });

    it('does not leak helpers as page globals', () => {
        const dom = new JSDOM('<body></body>', { runScripts: 'dangerously', url: 'https://example.org/' });
        runWidgets(dom, 'https://chm.cbd.int/widgets.js');
        expect((dom.window as any).initWidget).toBeUndefined();
        expect((dom.window as any).onReady).toBeUndefined();
    });

    it('refuses untrusted data-url origins and upgrades http providers to https', async () => {
        // the http:// fixture is intentional: oembed.js can still emit one
        const dom = page(`${placeholder('https://cbd.int.evil.com')}${placeholder('http://chm.cbd.int')}`);
        runWidgets(dom, 'https://chm.cbd.int/widgets.js');
        await ready(dom);
        const [evil, upgraded] = frames(dom);
        expect(evil.src.startsWith('https://chm.cbd.int/app/assets/param-missing.html')).toBe(true);
        expect(upgraded.src.startsWith('https://chm.cbd.int/en/share/embed/x?embed=true&q=1')).toBe(true);
    });

    it('upgrades an http widgets.js script origin to https', async () => {
        const dom = page('<div class="scbd-chm-embed" data-access-key="k"></div>');
        runWidgets(dom, 'http://bch.cbd.int/widgets.js');
        await ready(dom);
        expect(new URL(frames(dom)[0].src).origin).toBe('https://bch.cbd.int');
    });

    it('trusts a localhost provider only from a localhost host page', async () => {
        const local = 'http://localhost:9200';
        const remote = page(placeholder(local));
        runWidgets(remote, 'https://chm.cbd.int/widgets.js');
        await ready(remote);
        expect(frames(remote)[0].src.startsWith('https://chm.cbd.int/app/assets/param-missing.html')).toBe(true);

        const dev = page(placeholder(local), 'http://localhost:3000/');
        runWidgets(dev, 'https://chm.cbd.int/widgets.js');
        await ready(dev);
        expect(new URL(frames(dev)[0].src).origin).toBe(local);
    });

    it('still resizes when an element id clobbers the listener global', async () => {
        const chm = 'https://chm.cbd.int';
        const dom = page(`<a id="scbdChWidgetMessageListener"></a>${placeholder(chm)}`);
        runWidgets(dom, `${chm}/widgets.js`);
        await ready(dom);
        const [frame] = frames(dom);
        resize(dom, frame, frame.contentWindow, chm);
        expect(frame.getAttribute('height')).toBe('920');
    });

    it('lets a frame resize only its own embed', async () => {
        const chm = 'https://chm.cbd.int';
        const absch = 'https://absch.cbd.int';
        const dom = page(`${placeholder(chm)}${placeholder(absch)}`);
        runWidgets(dom, `${chm}/widgets.js`);
        await ready(dom);
        const [a, b] = frames(dom);

        resize(dom, a, b.contentWindow, chm); // sibling window using A's name
        resize(dom, a, a.contentWindow, absch); // another provider's origin
        expect(a.getAttribute('height')).toBe('500');
        expect(b.getAttribute('height')).toBe('500');

        resize(dom, a, a.contentWindow, chm);
        expect(a.getAttribute('height')).toBe('920');
        expect(b.getAttribute('height')).toBe('500');
    });
});
