
// The whole file is one IIFE: helpers are not page globals, and each execution
// captures its own origin when it runs. cbd-events re-runs this script on each
// article visit, and a page can load both the CHM and ABSCH/BCH widgets.js.
// Only window.scbdChWidgetMessageListener is shared, so one listener serves
// every execution.
(function () {
  const defaultOrigin = scriptOrigin(document.currentScript) || findOrigin() || 'https://absch.cbddev.xyz'

function embedIFrame(widget, options){

    if(!options.src)
        return;
        
    var iframe = document.createElement('iframe');
    
    iframe.setAttribute('name', Math.floor((1 + Math.random()) * 0x10000).toString(16));
    iframe.setAttribute('src', `${options.src}&iframe=${iframe.name}`);
    iframe.setAttribute('width', options.width||'100%');
    iframe.setAttribute('height', options.height||500);
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('data-scbd-widget', '')

    widget.parentNode.replaceChild(iframe, widget);

    // One listener per window, however many iframes or script runs.
    if (typeof window.scbdChWidgetMessageListener !== 'function') {
      window.scbdChWidgetMessageListener = onWidgetMessage
      window.addEventListener('message', onWidgetMessage)
    }
  }

  function onWidgetMessage (evt) {
    if (!isTrustedOrigin(evt.origin) || !evt.data || typeof evt.data !== 'string') {
      return
    }

    let data
    try { data = JSON.parse(evt.data) } catch { return }
    if (!data || data.type !== 'setClientHeight') {
      return
    }

    const iframe = [...document.querySelectorAll('iframe[data-scbd-widget]')]
      .find((e) => e.name === data.iframe && e.contentWindow === evt.source)
    // the message must come from the iframe's own provider origin
    if (!iframe || scriptOrigin(iframe) !== evt.origin) {
      return
    }

    const height = Number(data.height)
    iframe.setAttribute('height', (isFinite(height) && height > 0) ? (height + 20) : iframe.height)
  }

  // localhost is trusted only when the host page itself is on localhost
  function isTrustedOrigin (value) {
    try {
      const url = new URL(value)
      if (url.hostname === 'localhost') {
        return window.location.hostname === 'localhost' && /^https?:$/.test(url.protocol)
      }
      return url.protocol === 'https:' &&
        (/\.cbd\.int$/i.test(url.hostname) || /\.cbddev\.xyz$/i.test(url.hostname))
    } catch {
      return false
    }
  }

  // the trusted origin of a URL, upgrading http to https except on localhost
  function trustedOrigin (value) {
    try {
      const url = new URL(value)
      if (url.protocol === 'http:' && url.hostname !== 'localhost') {
        url.protocol = 'https:'
      }
      return isTrustedOrigin(url.origin) ? url.origin : undefined
    } catch {
      return undefined
    }
  }

  function scriptOrigin (element) {
    return trustedOrigin(element?.src)
  }

  // A placeholder with a data-url from a trusted clearing-house belongs to that
  // provider, whichever widgets.js happens to process it.
  function widgetOrigin (widget, fallback) {
    return trustedOrigin(widget.dataset.url) || fallback
  }

function embedRecord(){
    // if(!id)id, options
    //     return; widget.dataset

    var widgetInfo;
    widgetInfo = [...document.getElementsByClassName('scbd-ch-embed')];
    for (var key in widgetInfo) {
        if (Object.hasOwnProperty.call(widgetInfo, key)) {
            const widget = widgetInfo[key];                
            if(widget.dataset.type == 'record' && widget.dataset.recordId){            
                const iframeSrc = `${defaultOrigin}/database/${widget.dataset.recordId}?embed=true`
                var width = getAttributeValue(widget, 'width') || '100%';
                var height = getAttributeValue(widget, 'height') || '500';
                
                var options = {
                    src : iframeSrc,
                    width : width,
                    height: height
                }
                embedIFrame(widget, options)
            }
        }
    }

}

function embedCountryProfile(code, options){

}

function embedSearchResult(searchKey, options){

}

function getAttributeValue(widget, attribute){

    if(widget.attributes[attribute])
        return widget.attributes[attribute].value;
    else if(widget.dataset[attribute])
        return widget.dataset[attribute];
}
function onReady(callbackFunc) {

    if (document.readyState !== 'loading') {//already loaded
        callbackFunc();
    } else if (document.addEventListener) {//modern browser
        document.addEventListener('DOMContentLoaded', callbackFunc);
    } else {//old IE
        document.attachEvent('onreadystatechange', function() {
            if (document.readyState === 'complete') {
                callbackFunc();
            }
        });
    }
}

function initWidget (runOrigin) {
    const widgets = findScbdWidgets();
    
    for (var key in widgets) {
        if (Object.hasOwnProperty.call(widgets, key)) {
            const widget = widgets[key];   
            const origin = widgetOrigin(widget, runOrigin)
            const locale = widget.dataset.locale || 'en'        
            if(widget.dataset.accessKey || widget.dataset.legacySchema || widget.dataset.legacyCountries || widget.dataset.url){            

                var width = getAttributeValue(widget, 'width')   || '100%';
                var height = getAttributeValue(widget, 'height') || '500';
                var type = getAttributeValue(widget, 'type')   || 'chm-document';
                
                let iframeSrc = `${origin}/${locale}/share/embed/${type}`
                if(widget.dataset.url){
                    try {
                        const dataUrl = new URL(widget.dataset.url);
                        if (trustedOrigin(widget.dataset.url) === origin) {
                            const safeParams = new URLSearchParams();
                            safeParams.set('embed', 'true');
                            
                            // Safely pass through query parameters
                            for (const [key, value] of dataUrl.searchParams) {
                                // Filter out dangerous protocols and HTML injection attempts
                                if (/javascript:|data:|vbscript:/i.test(value) || /[<>]/.test(key) || /[<>]/.test(value)) {
                                    continue; 
                                }
                                // Ensure we don't accidentally overwrite the embed flag
                                if (key.toLowerCase() !== 'embed') {
                                    safeParams.append(key, value);
                                }
                            }

                            // Clean leading slashes from pathname to avoid double-slashes in the final URL
                            const cleanPathname = dataUrl.pathname.replace(/^\/+/, '');
                            iframeSrc = `${origin}/${cleanPathname}?${safeParams.toString()}`;
                        }
                        else {
                            embedIFrame(widget, {src: `${origin}/app/assets/param-missing.html`});
                            continue;
                        }
                    } catch (e) {
                        // URL is invalid
                        embedIFrame(widget, {src: `${origin}/app/assets/param-missing.html`});
                        continue;
                    }
                }
                else if(widget.dataset.accessKey)
                    iframeSrc += `/${widget.dataset.accessKey}?embed=true`;
                else if(widget.dataset.legacySchema || widget.dataset.legacyCountries || widget.dataset.legacyRegions){
                    iframeSrc += `/legacy-widget?embed=true`

                    if(widget.dataset.legacySchema){
                        var schemas = widget.dataset.legacySchema.split(/;|,|\s/)
                        iframeSrc += `&schema=${schemas.join('&schema=')}`;
                    }
                    if(widget.dataset.legacyCountries){
                        var countries = widget.dataset.legacyCountries.split(/;|,|\s/)
                        iframeSrc += `&country=${countries.join('&country=')}`;
                    }
                    if(widget.dataset.legacyRegions){
                        var regions = widget.dataset.legacyRegions.split(/;|,|\s/)
                        iframeSrc += `&region=${regions.join('&region=')}`;
                    }
                }
                var options = {
                    src : iframeSrc,
                    width : width,
                    height: height
                }
                embedIFrame(widget, options)
            }
            else{
                embedIFrame(widget, {src: `${origin}/app/assets/param-missing.html`})
            }
        }
    }
}

function findScbdWidgets(className){
    className = className || ['scbd-chm-embed']
    const widgetElements = className.map(e=>{
                                return [...document.getElementsByClassName(e)];
                            });
    
    return widgetElements.flat();
}


function findOrigin(){
    var scripts = document.getElementsByTagName('script');

    for (let i = 0; i < scripts.length; i++) {
        const element = scripts[i];
        const origin = scriptOrigin(element);
        if (origin && /\/widgets\.js/.test(new URL(element.src).pathname)) {
          return origin
        }
    }
}

// window.scbdChEmbed = {
//     embedRecord,
//     embedCountryProfile,
//     embedSearchResult
// }
onReady(function () { initWidget(defaultOrigin) })
})()
    