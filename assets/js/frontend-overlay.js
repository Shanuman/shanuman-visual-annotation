/* global shanumanVaConfig */
( function () {
	const cfg             = typeof shanumanVaConfig !== 'undefined' ? shanumanVaConfig : {};
	const primaryColor    = cfg.buttonColor || '#2271b1';
	const accentColor     = cfg.accentColor || '#46b450';
	const reopenColor     = cfg.reopenColor || '#f56e28';
	const attentionColor  = cfg.attentionColor || '#d63638';
	const dimColor        = cfg.dimColor || '#000000';
	const dimOpacity      = ( cfg.dimOpacity !== undefined && cfg.dimOpacity !== '' ) ? parseFloat( cfg.dimOpacity ) : 0.7;
	const configuredWidth = parseInt( cfg.formWidth, 10 ) || 420;
	const pinSize         = Math.max( 18, Math.min( 36, parseInt( cfg.pinSize, 10 ) || 24 ) );
	const halfPin         = pinSize / 2;

	// Dynamic Typography Engine
	const baseFontSizeNum  = parseInt( cfg.baseFontSize, 10 ) || 13;
	const smallFontSizeNum = Math.max( 11, baseFontSizeNum - 2 );
	const baseFontSize     = `${ baseFontSizeNum }px`;
	const smallFontSize    = `${ smallFontSizeNum }px`;

	const activePins = [];
	let isAnnotating = false;
	let highlightBox = null;
	let isShowResolved = false;
	let isOverlayVisible = true;
	let isDimBackgroundActive = false;
	let dimBackdropNode = null;
	let isMutating = false;
	let lastPointerDownOnPin = 0;

	document.addEventListener( 'pointerdown', ( e ) => {
		if ( e.target && e.target.closest && ( e.target.closest( '.shanuman-va-pin' ) || e.target.closest( '.shanuman-va-pin-form' ) ) ) {
			lastPointerDownOnPin = Date.now();
		}
	}, true );

	const responsiveStyle = document.createElement( 'style' );
	responsiveStyle.innerHTML = `
		#shanuman-va-toolbar-dock { position: fixed !important; bottom: 20px !important; left: 20px !important; right: 20px !important; z-index: 999999 !important; display: flex !important; justify-content: space-between !important; align-items: center !important; gap: 12px !important; pointer-events: none !important; box-sizing: border-box !important; }
		#shanuman-va-bottom-left-toolbar, #shanuman-va-bottom-right-toolbar { position: static !important; pointer-events: none !important; display: flex; flex-wrap: wrap !important; gap: 10px !important; align-items: center !important; }
		#shanuman-va-toolbar-dock.shanuman-va-hidden #shanuman-va-bottom-right-toolbar { display: none !important; }
		#shanuman-va-bottom-left-toolbar > *, #shanuman-va-bottom-right-toolbar > * { pointer-events: auto !important; }
		@media (max-width: 820px) and (min-width: 541px) {
			#shanuman-va-toolbar-dock { bottom: 14px !important; left: 12px !important; right: 12px !important; gap: 6px !important; flex-direction: row !important; justify-content: space-between !important; }
			#shanuman-va-bottom-left-toolbar, #shanuman-va-bottom-right-toolbar { flex-wrap: nowrap !important; gap: 6px !important; }
			#shanuman-va-bottom-left-toolbar button, #shanuman-va-bottom-right-toolbar button { font-size: 11px !important; padding: 7px 10px !important; border-radius: 16px !important; white-space: nowrap !important; margin: 0 !important; line-height: 1.2 !important; }
		}
		@media (max-width: 540px) {
			#shanuman-va-toolbar-dock { bottom: 10px !important; left: 8px !important; right: 8px !important; flex-direction: column !important; align-items: center !important; gap: 6px !important; }
			#shanuman-va-bottom-left-toolbar, #shanuman-va-bottom-right-toolbar { width: 100% !important; justify-content: center !important; gap: 6px !important; }
			#shanuman-va-bottom-left-toolbar button, #shanuman-va-bottom-right-toolbar button { font-size: 11.5px !important; padding: 7px 11px !important; border-radius: 16px !important; white-space: nowrap !important; margin: 0 !important; line-height: 1.2 !important; }
			#shanuman-va-pin-jump-popover { left: 8px !important; right: 8px !important; width: auto !important; }
		}
	`;
	document.head.appendChild( responsiveStyle );

	function ensureToolbarDock() {
		let dock = document.getElementById( 'shanuman-va-toolbar-dock' );
		if ( ! dock ) {
			dock = document.createElement( 'div' );
			dock.id = 'shanuman-va-toolbar-dock';
			document.body.appendChild( dock );
		}
		return dock;
	}

	const hexToRgb = ( hex ) => {
		let c;
		if ( /^#([A-Fa-f0-9]{3}){1,2}$/.test( hex ) ) {
			c = hex.substring( 1 ).split( '' );
			if ( c.length === 3 ) {
				c = [ c[0], c[0], c[1], c[1], c[2], c[2] ];
			}
			c = '0x' + c.join( '' );
			return [ ( c >> 16 ) & 255, ( c >> 8 ) & 255, c & 255 ].join( ',' );
		}
		return '0, 0, 0';
	};

	const buildRestHeaders = ( extra = {} ) => {
		const headers = { 'X-WP-Nonce': cfg.nonce || '', ...extra };
		if ( cfg.guestNonce ) {
			headers['X-Shanuman-Guest-Nonce'] = cfg.guestNonce;
		}
		if ( cfg.guestSession ) {
			headers['X-Shanuman-Guest-Session'] = cfg.guestSession;
		}
		return headers;
	};

	const escapeHtml = ( str ) => {
		if ( str === null || str === undefined ) {
			return '';
		}
		return String( str )
			.replace( /&/g, '&amp;' )
			.replace( /</g, '&lt;' )
			.replace( />/g, '&gt;' )
			.replace( /"/g, '&quot;' )
			.replace( /'/g, '&#039;' );
	};

	const captureEnvironmentMeta = () => {
		const w = window.innerWidth || 0;
		const h = window.innerHeight || 0;
		const device = w < 768 ? 'Mobile' : ( w <= 1024 ? 'Tablet' : 'Desktop' );
		const ua = navigator.userAgent || '';
		let browser = 'Browser';
		if ( /Edg\//i.test( ua ) ) {
			browser = 'Edge';
		} else if ( /OPR\/|Opera/i.test( ua ) ) {
			browser = 'Opera';
		} else if ( /Firefox\//i.test( ua ) ) {
			browser = 'Firefox';
		} else if ( /Chrome\/|CriOS\//i.test( ua ) ) {
			browser = 'Chrome';
		} else if ( /Safari\//i.test( ua ) ) {
			browser = 'Safari';
		}
		let os = '';
		if ( /iPhone|iPad|iPod/i.test( ua ) ) {
			os = 'iOS';
		} else if ( /Android/i.test( ua ) ) {
			os = 'Android';
		} else if ( /Mac OS X|Macintosh/i.test( ua ) ) {
			os = 'macOS';
		} else if ( /Windows/i.test( ua ) ) {
			os = 'Windows';
		} else if ( /Linux/i.test( ua ) ) {
			os = 'Linux';
		}
		return {
			device,
			viewport: `${ w }\u00D7${ h }`,
			browser,
			os,
		};
	};

	const isTypingTarget = ( el ) => {
		if ( ! el ) {
			return false;
		}
		const tag = ( el.tagName || '' ).toUpperCase();
		return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean( el.isContentEditable );
	};

	const showConfirmModal = ( { title, message, confirmLabel = 'Delete', onConfirm } ) => {
		const existing = document.getElementById( 'shanuman-va-confirm-backdrop' );
		if ( existing ) {
			existing.remove();
		}
		const backdrop = document.createElement( 'div' );
		backdrop.id = 'shanuman-va-confirm-backdrop';
		backdrop.setAttribute( 'role', 'dialog' );
		backdrop.setAttribute( 'aria-modal', 'true' );
		backdrop.style.cssText = 'position: fixed; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(2px); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 1000001; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';

		const card = document.createElement( 'div' );
		card.style.cssText = 'width: min(390px, 100%); background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px 22px; box-shadow: 0 20px 44px rgba(15,23,42,0.24); box-sizing: border-box; color: #0f172a;';
		card.innerHTML = `
			<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
				<span style="width:32px;height:32px;border-radius:999px;background:#fef2f2;color:${ escapeHtml( attentionColor ) };display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
					<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path></svg>
				</span>
				<strong style="font-size:15.5px;line-height:1.3;color:#0f172a;">${ escapeHtml( title ) }</strong>
			</div>
			<p style="margin:0 0 18px;font-size:13px;line-height:1.5;color:#334155;">${ escapeHtml( message ) }</p>
			<div style="display:flex;justify-content:flex-end;gap:8px;">
				<button type="button" class="shanuman-va-modal-cancel" style="background:#ffffff;color:#334155;border:1px solid #cbd5e1;border-radius:8px;padding:7px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">Cancel</button>
				<button type="button" class="shanuman-va-modal-confirm" style="background:${ escapeHtml( attentionColor ) };color:#ffffff;border:none;border-radius:8px;padding:7px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">${ escapeHtml( confirmLabel ) }</button>
			</div>
		`;

		const close = () => {
			document.removeEventListener( 'keydown', onKey );
			backdrop.remove();
		};
		const onKey = ( e ) => {
			if ( e.key === 'Escape' ) {
				e.stopPropagation();
				close();
			}
		};

		card.addEventListener( 'click', ( e ) => e.stopPropagation() );
		backdrop.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
			close();
		} );
		card.querySelector( '.shanuman-va-modal-cancel' ).addEventListener( 'click', close );
		const confirmBtn = card.querySelector( '.shanuman-va-modal-confirm' );
		confirmBtn.addEventListener( 'click', () => {
			close();
			if ( typeof onConfirm === 'function' ) {
				onConfirm();
			}
		} );

		document.addEventListener( 'keydown', onKey );
		backdrop.appendChild( card );
		document.body.appendChild( backdrop );
		confirmBtn.focus();
	};

	const cursorStyle = document.createElement( 'style' );
	cursorStyle.innerHTML = 'body.shanuman-va-is-annotating * { cursor: crosshair !important; }';
	document.head.appendChild( cursorStyle );

	// Compensate for themes/builders (e.g. Kubio, Elementor, Divi) that set position: relative
	// on <body> while WordPress #wpadminbar offsets <html> by 32px (46px on mobile).
	function getBodyOffset() {
		const bodyStyle = window.getComputedStyle( document.body );
		if ( bodyStyle.position === 'static' && bodyStyle.transform === 'none' ) {
			return { x: 0, y: 0 };
		}
		const bodyRect = document.body.getBoundingClientRect();
		const borderLeft = parseFloat( bodyStyle.borderLeftWidth ) || 0;
		const borderTop = parseFloat( bodyStyle.borderTopWidth ) || 0;
		return {
			x: bodyRect.left + window.scrollX + borderLeft,
			y: bodyRect.top + window.scrollY + borderTop,
		};
	}

	function deactivateDimMode() {
		toggleDimBackdrop( false );
		const dimBtn = document.getElementById( 'shanuman-va-dim-btn' );
		if ( dimBtn ) {
			dimBtn.textContent = 'Focus Mode On';
			dimBtn.style.backgroundColor = '#1d2327';
		}
	}

	function showHighlight( element ) {
		if ( ! element ) {
			return;
		}
		if ( ! highlightBox ) {
			highlightBox = document.createElement( 'div' );
			highlightBox.id = 'shanuman-va-target-highlight';
			highlightBox.style.position = 'absolute';
			highlightBox.style.boxSizing = 'border-box';
			highlightBox.style.border = `2px solid ${ attentionColor }`;
			highlightBox.style.backgroundColor = `rgba(${ hexToRgb( attentionColor ) }, 0.08)`;
			highlightBox.style.pointerEvents = 'none';
			highlightBox.style.zIndex = '999997';
			highlightBox.style.transition = 'all 0.2s ease-in-out';
			document.body.appendChild( highlightBox );
		} else {
			highlightBox.style.border = `2px solid ${ attentionColor }`;
			highlightBox.style.backgroundColor = `rgba(${ hexToRgb( attentionColor ) }, 0.08)`;
		}
		const rect = element.getBoundingClientRect();
		const origin = getBodyOffset();
		highlightBox.style.left = `${ Math.round( rect.left + window.scrollX - origin.x ) }px`;
		highlightBox.style.top = `${ Math.round( rect.top + window.scrollY - origin.y ) }px`;
		highlightBox.style.width = `${ Math.round( rect.width ) }px`;
		highlightBox.style.height = `${ Math.round( rect.height ) }px`;
		highlightBox.style.display = 'block';
	}

	function hideHighlight() {
		if ( highlightBox ) {
			highlightBox.style.display = 'none';
		}
	}

	function toggleDimBackdrop( activate ) {
		isDimBackgroundActive = activate;
		if ( activate ) {
			if ( ! dimBackdropNode ) {
				dimBackdropNode = document.createElement( 'div' );
				dimBackdropNode.id = 'shanuman-va-dim-backdrop';
				dimBackdropNode.style.position = 'fixed';
				dimBackdropNode.style.inset = '0';
				dimBackdropNode.style.width = '100%';
				dimBackdropNode.style.height = '100%';
				dimBackdropNode.style.backgroundColor = `rgba(${ hexToRgb( dimColor ) }, ${ dimOpacity })`;
				dimBackdropNode.style.zIndex = '999990';
				dimBackdropNode.style.pointerEvents = 'auto';

				dimBackdropNode.addEventListener( 'click', () => {
					document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( f ) => {
						f.style.display = 'none';
					} );
					hideHighlight();
					deactivateDimMode();
				} );
				document.body.appendChild( dimBackdropNode );
			} else {
				dimBackdropNode.style.backgroundColor = `rgba(${ hexToRgb( dimColor ) }, ${ dimOpacity })`;
			}
			dimBackdropNode.style.display = 'block';
		} else if ( dimBackdropNode ) {
			dimBackdropNode.style.display = 'none';
		}
	}

	function getXPath( element ) {
		if ( ! element || element.nodeType !== 1 ) {
			return '';
		}
		if ( element.id && ! element.id.startsWith( 'shanuman-va-' ) && ! /["']/.test( element.id ) ) {
			return `//*[@id="${ element.id }"]`;
		}
		const parts = [];
		let current = element;
		while ( current && current.nodeType === 1 ) {
			const tagName = current.nodeName.toLowerCase();
			if ( tagName === 'body' ) {
				parts.unshift( '//body' );
				break;
			}
			if ( current.id && ! current.id.startsWith( 'shanuman-va-' ) && ! /["']/.test( current.id ) ) {
				parts.unshift( `//*[@id="${ current.id }"]` );
				break;
			}
			if ( [ 'footer', 'header', 'main' ].includes( tagName ) ) {
				if ( document.getElementsByTagName( tagName ).length === 1 ) {
					parts.unshift( `//${ tagName }` );
					break;
				}
			}
			let index = 1;
			let sibling = current.previousElementSibling;
			while ( sibling ) {
				if (
					sibling.nodeName.toLowerCase() === tagName &&
					! sibling.id.startsWith( 'shanuman-va-' ) &&
					! sibling.classList.contains( 'shanuman-va-pin' )
				) {
					index++;
				}
				sibling = sibling.previousElementSibling;
			}
			parts.unshift( `${ tagName }[${ index }]` );
			current = current.parentElement;
		}
		return parts.join( '/' );
	}

	function updateFormPosition( form, absoluteX, absoluteY ) {
		const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
		const viewportHeight = document.documentElement.clientHeight || window.innerHeight;

		let formWidth = configuredWidth;
		if ( viewportWidth < formWidth + 20 ) {
			formWidth = Math.max( 240, viewportWidth - 20 );
		}
		form.style.width = `${ formWidth }px`;
		form.style.maxWidth = `${ Math.max( 240, viewportWidth - 20 ) }px`;

		const wasHidden = form.style.display === 'none';
		if ( wasHidden ) {
			form.style.visibility = 'hidden';
			form.style.display = 'block';
		}

		form.style.maxHeight = 'none';
		let formHeight = form.offsetHeight || 250;
		if ( formHeight > viewportHeight - 20 ) {
			formHeight = viewportHeight - 20;
		}

		if ( wasHidden ) {
			form.style.display = 'none';
			form.style.visibility = 'visible';
		}

		const scrollX = window.scrollX;
		const scrollY = window.scrollY;

		let left = absoluteX + 15;
		let top = absoluteY - 15;

		if ( left + formWidth > scrollX + viewportWidth - 10 ) {
			left = scrollX + viewportWidth - formWidth - 10;
		}
		if ( left < scrollX + 10 ) {
			left = scrollX + 10;
		}

		if ( top + formHeight > scrollY + viewportHeight - 10 ) {
			top = scrollY + viewportHeight - formHeight - 10;
		}
		if ( top < scrollY + 10 ) {
			top = scrollY + 10;
		}

		const origin = getBodyOffset();
		form.style.left = `${ Math.round( left - origin.x ) }px`;
		form.style.top = `${ Math.round( top - origin.y ) }px`;
		form.style.maxHeight = `${ viewportHeight - 20 }px`;
		form.style.overflowY = 'auto';
	}

	function repositionFormForPin( pinData ) {
		if ( ! pinData || ! pinData.element || ! pinData.formNode || pinData.formNode.style.display !== 'block' ) {
			return;
		}
		const r = pinData.element.getBoundingClientRect();
		const absX = r.left + window.scrollX + ( r.width * ( parseFloat( pinData.percentX ) / 100 ) );
		const absY = r.top + window.scrollY + ( r.height * ( parseFloat( pinData.percentY ) / 100 ) );
		updateFormPosition( pinData.formNode, absX, absY );
	}

	function bindAutoGrow( textarea, pinData ) {
		if ( ! textarea ) {
			return;
		}
		const resize = () => {
			if ( textarea.offsetParent === null ) {
				return;
			}
			textarea.style.height = 'auto';
			textarea.style.height = `${ Math.max( textarea.scrollHeight, 62 ) }px`;
			repositionFormForPin( pinData );
		};
		textarea.style.overflowY = 'hidden';
		textarea.addEventListener( 'input', resize );
		resize();
	}

	function exitAnnotatingMode() {
		isAnnotating = false;
		document.body.classList.remove( 'shanuman-va-is-annotating' );
		hideHighlight();
		const toggleBtn = document.getElementById( 'shanuman-va-toggle-btn' );
		if ( toggleBtn ) {
			toggleBtn.textContent = 'Add Comment';
			toggleBtn.style.backgroundColor = primaryColor;
		}
	}

	function markPinAndRepliesSeen( pinData, pinNode ) {
		const currentUserId = parseInt( cfg.currentUserId, 10 );
		const isPinAuthor   = currentUserId > 0 && parseInt( pinData.author_id, 10 ) === currentUserId;
		const pinSeenBy     = Array.isArray( pinData.seen_by ) ? pinData.seen_by : [];
		const isPinUnread   = ! isPinAuthor && ! pinSeenBy.includes( currentUserId ) && pinData.status === 'saved';

		if ( isPinUnread ) {
			pinData.seen_by = [ ...pinSeenBy, currentUserId ];
			if ( pinNode ) {
				pinNode.dataset.unread = 'false';
				pinNode.style.backgroundColor = primaryColor;
			}
			fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/seen`, {
				method: 'POST',
				headers: buildRestHeaders(),
			} ).catch( () => {} );
		}

		if ( Array.isArray( pinData.replies ) ) {
			pinData.replies.forEach( ( r ) => {
				const replySeenBy = Array.isArray( r.seen_by ) ? r.seen_by : [];
				if ( parseInt( r.user_id, 10 ) !== currentUserId && ! replySeenBy.includes( currentUserId ) ) {
					r.seen_by = [ ...replySeenBy, currentUserId ];
					fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/replies/${ encodeURIComponent( r.id ) }/seen`, {
						method: 'POST',
						headers: buildRestHeaders(),
					} ).catch( () => {} );
				}
			} );
			if ( pinNode ) {
				const dot = pinNode.querySelector( '.shanuman-va-unread-dot' );
				if ( dot ) {
					dot.remove();
				}
			}
		}
	}

	const getPinPriority = ( p ) => {
		const raw = String( ( p && p.priority ) || '' ).toLowerCase();
		if ( raw === 'high' || raw === 'medium' || raw === 'low' ) {
			return raw;
		}
		return p && p.flagged ? 'high' : 'none';
	};

	const getPriorityColor = ( priority ) => {
		if ( priority === 'high' ) return attentionColor;
		if ( priority === 'medium' ) return reopenColor;
		if ( priority === 'low' ) return accentColor;
		return '#8c8f94';
	};

	const getPriorityLabel = ( priority ) => {
		if ( priority === 'high' ) return 'High';
		if ( priority === 'medium' ) return 'Medium';
		if ( priority === 'low' ) return 'Low';
		return '';
	};

	const syncPinPriorityBadge = ( pinNode, priority, isApproved = false ) => {
		if ( ! pinNode ) return;
		pinNode.dataset.priority = priority;
		const existing = pinNode.querySelector( '.shanuman-va-priority-badge' );
		if ( priority === 'none' ) {
			if ( existing ) existing.remove();
			return;
		}
		const color = isApproved ? '#94a3b8' : getPriorityColor( priority );
		const badge = existing || document.createElement( 'span' );
		badge.className = 'shanuman-va-priority-badge';
		badge.title = isApproved
			? `Archived priority: ${ getPriorityLabel( priority ) }`
			: `Priority: ${ getPriorityLabel( priority ) }`;
		badge.style.cssText = `position: absolute; top: -6px; left: -6px; width: 13px; height: 13px; border-radius: 50%; background: ${ color }; border: 1.5px solid #ffffff; transform: rotate(45deg); display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 3px rgba(0,0,0,0.3); opacity: ${ isApproved ? '0.85' : '1' }; pointer-events: none;`;
		badge.innerHTML = '<svg viewBox="0 0 24 24" width="8" height="8" stroke="#ffffff" stroke-width="2.5" fill="#ffffff" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>';
		if ( ! existing ) {
			pinNode.appendChild( badge );
		}
	};

	function renderTemporaryPin( x, y, pinData ) {
		const currentUserId = parseInt( cfg.currentUserId, 10 );
		const isPinAuthor   = currentUserId > 0 && parseInt( pinData.author_id, 10 ) === currentUserId;
		const pinSeenBy     = Array.isArray( pinData.seen_by ) ? pinData.seen_by : [];
		const isPinUnread   = ! isPinAuthor && ! pinSeenBy.includes( currentUserId ) && pinData.status === 'saved';

		const hasUnreadReply = Array.isArray( pinData.replies ) && pinData.replies.some( ( r ) => {
			return parseInt( r.user_id, 10 ) !== currentUserId && ! ( Array.isArray( r.seen_by ) ? r.seen_by : [] ).includes( currentUserId );
		} );

		let pinBgColor = primaryColor;
		let pinOutline = '2px solid #ffffff';

		if ( pinData.status === 'draft' || isPinUnread ) {
			pinBgColor = attentionColor;
		} else if ( pinData.status === 'approved' ) {
			pinBgColor = accentColor;
		} else if ( pinData.status === 'reopened' ) {
			pinBgColor = primaryColor;
			pinOutline = `2px solid ${ reopenColor }`;
		}

		const pin = document.createElement( 'div' );
		pin.className = 'shanuman-va-pin';
		if ( pinData.id ) {
			pin.dataset.id = String( pinData.id );
		}
		pin.dataset.status = pinData.status || 'saved';
		pin.dataset.unread = isPinUnread ? 'true' : 'false';
		const origin = getBodyOffset();
		pin.style.position = 'absolute';
		pin.style.left = `${ Math.round( x - origin.x - halfPin ) }px`;
		pin.style.top = `${ Math.round( y - origin.y - pinSize ) }px`;
		pin.style.width = `${ pinSize }px`;
		pin.style.height = `${ pinSize }px`;
		pin.style.backgroundColor = pinBgColor;
		pin.style.border = pinOutline;
		pin.style.borderRadius = '50% 50% 50% 0';
		pin.style.transform = 'rotate(-45deg)';
		pin.style.boxShadow = '0 2px 6px rgba(0,0,0,0.3)';
		pin.style.cursor = 'pointer';
		pin.style.zIndex = '999998';
		pin.style.display = isOverlayVisible ? 'block' : 'none';

		if ( hasUnreadReply && pinData.status !== 'draft' ) {
			const dot = document.createElement( 'span' );
			dot.className = 'shanuman-va-unread-dot';
			dot.title = 'Unread reply';
			dot.style.cssText = `position: absolute; top: -5px; right: -5px; width: 11px; height: 11px; border-radius: 50%; background: ${ attentionColor }; border: 2px solid #ffffff; box-shadow: 0 1px 4px rgba(0,0,0,0.38); transform: rotate(45deg); z-index: 2; pointer-events: none;`;
			pin.appendChild( dot );
		}

		if ( pinData.status !== 'draft' ) {
			syncPinPriorityBadge( pin, getPinPriority( pinData ), pinData.status === 'approved' );
		}

		const form = document.createElement( 'div' );
		form.className = 'shanuman-va-pin-form';
		form.style.position = 'absolute';
		form.style.backgroundColor = '#ffffff';
		form.style.border = '1px solid #ccd0d4';
		form.style.boxShadow = '0 6px 20px rgba(0,0,0,0.18)';
		form.style.padding = '14px';
		form.style.borderRadius = '6px';
		form.style.zIndex = '999999';
		form.style.boxSizing = 'border-box';
		form.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif';
		form.style.fontSize = baseFontSize;
		form.style.lineHeight = '1.45';
		form.style.color = '#1d2327';
		form.style.display = pinData.status === 'draft' ? 'block' : 'none';

		form.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
		} );

		document.body.appendChild( pin );
		document.body.appendChild( form );

		pinData.domNode = pin;
		pinData.formNode = form;

		if ( pinData.status !== 'draft' ) {
			let editingReplyId = null;

			const renderThreadContent = ( options = {} ) => {
				const existingReplyInput = form.querySelector( '.shanuman-va-reply-input' );
				const preservedReplyDraft = options.clearReplyDraft
					? ''
					: ( existingReplyInput ? existingReplyInput.value : ( pinData._replyDraft || '' ) );
				const existingEditInput = form.querySelector( '.shanuman-va-edit-reply-input' );
				const preservedEditDraft = existingEditInput
					? { id: existingEditInput.dataset.id, value: existingEditInput.value }
					: null;
				pinData._replyDraft = preservedReplyDraft;

				const isApproved = pinData.status === 'approved';
				const isMainAuthor = currentUserId > 0 && currentUserId === parseInt( pinData.author_id, 10 );
				const canDeletePin = Boolean( cfg.isAdmin || isMainAuthor );
				const priority = getPinPriority( pinData );
				const isPrioritySet = priority !== 'none';
				const flagColor = getPriorityColor( priority );
				const flagTitle = ! isPrioritySet
					? 'Set Priority: High'
					: priority === 'high'
						? 'Priority: High — Click for Medium'
						: priority === 'medium'
							? 'Priority: Medium — Click for Low'
							: 'Priority: Low — Click to Clear';
				const flagLabel = isPrioritySet ? `${ getPriorityLabel( priority ) } Priority` : 'Set Priority';
				const flagBtnStyle = isPrioritySet
					? `background: ${ flagColor }; color: #ffffff; border: 1px solid ${ flagColor }; border-radius: 999px; padding: 2px 9px 2px 8px; min-width: 118px; cursor: pointer; display: inline-flex; align-items: center; justify-content: flex-start; gap: 5px; font-size: 10.5px; font-weight: 700; line-height: 1.35; white-space: nowrap; box-sizing: border-box;`
					: `background: #ffffff; color: #64748b; border: 1px solid #cbd5e1; border-radius: 999px; padding: 2px 9px 2px 8px; min-width: 118px; cursor: pointer; display: inline-flex; align-items: center; justify-content: flex-start; gap: 5px; font-size: 10.5px; font-weight: 600; line-height: 1.35; white-space: nowrap; box-sizing: border-box;`;
				const archivedFlagStyle = 'background: #f1f5f9; color: #64748b; border: 1px dashed #cbd5e1; border-radius: 999px; padding: 2px 9px 2px 8px; min-width: 118px; cursor: default; display: inline-flex; align-items: center; justify-content: flex-start; gap: 5px; font-size: 10.5px; font-weight: 600; line-height: 1.35; white-space: nowrap; box-sizing: border-box; opacity: 0.85;';
				const priorityControlHtml = isApproved
					? ( isPrioritySet
						? `<span class="shanuman-va-priority-archived" title="${ escapeHtml( `Archived priority: ${ getPriorityLabel( priority ) } — Reopen to change` ) }" style="${ archivedFlagStyle }">
								<svg viewBox="0 0 24 24" width="11" height="11" stroke="${ escapeHtml( flagColor ) }" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; opacity: 0.78;">
									<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
									<line x1="4" y1="22" x2="4" y2="15"></line>
								</svg>
								<span style="flex: 1; text-align: center;">${ escapeHtml( flagLabel ) }</span>
							</span>`
						: '' )
					: `<button type="button" class="shanuman-va-btn-flag" title="${ escapeHtml( flagTitle ) }" style="${ flagBtnStyle }">
								<svg viewBox="0 0 24 24" width="11" height="11" stroke="${ isPrioritySet ? '#ffffff' : 'currentColor' }" stroke-width="2" fill="${ isPrioritySet ? '#ffffff' : 'none' }" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0;">
									<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
									<line x1="4" y1="22" x2="4" y2="15"></line>
								</svg>
								<span style="flex: 1; text-align: center;">${ escapeHtml( flagLabel ) }</span>
							</button>`;

				const envMeta = pinData.env && typeof pinData.env === 'object' ? pinData.env : null;
				const envParts = envMeta ? [ envMeta.device, envMeta.viewport, envMeta.browser, envMeta.os ].filter( Boolean ) : [];
				const envStripHtml = envParts.length
					? `<div style="margin-top: 7px; font-size: 11px; color: #64748b; display: inline-flex; align-items: center; gap: 5px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 999px; padding: 2px 8px;">${ escapeHtml( envParts.join( ' \u00B7 ' ) ) }</div>`
					: '';

				let html = `
					<div style="margin-bottom: 10px; border-bottom: 1px solid #e2e4e7; padding-bottom: 10px;">
						<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 5px;">
							<strong style="color: #1d2327; font-size: ${ smallFontSize }; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0;">${ escapeHtml( pinData.author_name || 'Reviewer' ) }</strong>
							<div style="display: flex; gap: 8px; align-items: center; flex-shrink: 0; margin-left: auto;">
								${ cfg.dashboardUrl && ! cfg.isGuest && pinData.id ? `<a href="${ escapeHtml( cfg.dashboardUrl + '&highlight_pin=' + pinData.id ) }" class="shanuman-va-btn-dashboard" title="Open this card in WP Admin Dashboard" style="color: ${ primaryColor }; text-decoration: none; font-size: ${ smallFontSize }; font-weight: 600; white-space: nowrap;">Dashboard</a>` : '' }
								<button type="button" class="shanuman-va-btn-copy-link" style="background: none; border: none; color: #646970; cursor: pointer; font-size: ${ smallFontSize }; padding: 0; white-space: nowrap;">Copy Link</button>
								${ ! isApproved ? `<button type="button" class="shanuman-va-btn-approve" style="background: none; border: none; color: ${ accentColor }; cursor: pointer; font-size: ${ smallFontSize }; padding: 0; font-weight: bold; white-space: nowrap;">Approve</button>` : '' }
								${ isApproved ? `<button type="button" class="shanuman-va-btn-reopen" style="background: none; border: none; color: ${ reopenColor }; cursor: pointer; font-size: ${ smallFontSize }; padding: 0; font-weight: bold; white-space: nowrap;">Reopen</button>` : '' }
								${ canDeletePin ? `<button type="button" class="shanuman-va-btn-delete" style="background: none; border: none; color: ${ attentionColor }; cursor: pointer; font-size: ${ smallFontSize }; padding: 0; white-space: nowrap;">Delete</button>` : '' }
							</div>
						</div>
						<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; font-size: ${ smallFontSize }; color: #646970;">
							<span>${ escapeHtml( pinData.date || '' ) }</span>
							${ priorityControlHtml }
						</div>
						<div style="font-size: ${ baseFontSize }; color: #1d2327; white-space: pre-wrap;">${ escapeHtml( pinData.comment ) }</div>
						${ envStripHtml }
					</div>
				`;

				if ( Array.isArray( pinData.replies ) && pinData.replies.length > 0 ) {
					html += `<div class="shanuman-va-replies-list" style="margin-left: 6px; border-left: 2px solid ${ isApproved ? accentColor : primaryColor }; padding-left: 10px; margin-bottom: 10px;">`;

					pinData.replies.forEach( ( r ) => {
						const isReplyAuthor = currentUserId > 0 && currentUserId === parseInt( r.user_id, 10 );
						const canDeleteReply = Boolean( isReplyAuthor || cfg.isAdmin );
						const isEditing = editingReplyId === r.id;

						html += `<div style="margin-bottom: 10px;">
							<div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
								<div style="font-size: ${ smallFontSize }; color: #646970;">
									<strong style="color: #1d2327;">${ escapeHtml( r.author_name || 'Reviewer' ) }</strong>&nbsp;&bull;&nbsp;${ escapeHtml( r.date || '' ) }
									${ r.is_edited ? `<span title="Original: ${ escapeHtml( r.original_content || '' ) }" style="color: #8c8f94; margin-left: 4px; cursor: help;">&bull;&nbsp;Edited</span>` : '' }
								</div>
								${ ! isEditing ? `<div style="display: flex; gap: 6px;">
									${ isReplyAuthor ? `<button type="button" class="shanuman-va-btn-edit-reply" data-id="${ escapeHtml( r.id ) }" style="background: none; border: none; color: ${ primaryColor }; cursor: pointer; font-size: ${ smallFontSize }; padding: 0;">Edit</button>` : '' }
									${ canDeleteReply ? `<button type="button" class="shanuman-va-btn-delete-reply" data-id="${ escapeHtml( r.id ) }" style="background: none; border: none; color: ${ attentionColor }; cursor: pointer; font-size: ${ smallFontSize }; padding: 0;">Delete</button>` : '' }
								</div>` : '' }
							</div>`;

						if ( isEditing ) {
							html += `
								<div style="margin-top: 6px;">
									<textarea class="shanuman-va-edit-reply-input" data-id="${ escapeHtml( r.id ) }" rows="2" style="width: 100%; box-sizing: border-box; font-size: ${ baseFontSize }; padding: 6px; border: 1px solid ${ primaryColor }; border-radius: 4px; resize: none;">${ escapeHtml( r.content ) }</textarea>
									<div style="display: flex; justify-content: flex-end; gap: 6px; margin-top: 6px;">
										<button type="button" class="shanuman-va-btn-cancel-reply-edit" style="background: #f0f0f1; color: #2c3338; border: 1px solid #8c8f94; padding: 4px 8px; border-radius: 3px; font-size: ${ smallFontSize }; cursor: pointer;">Cancel</button>
										<button type="button" class="shanuman-va-btn-save-reply-edit" data-id="${ escapeHtml( r.id ) }" style="background: ${ primaryColor }; color: #ffffff; border: none; padding: 4px 10px; border-radius: 3px; font-size: ${ smallFontSize }; cursor: pointer;">Save</button>
									</div>
								</div>
							`;
						} else {
							html += `<div style="font-size: ${ baseFontSize }; color: #2c3338; margin-top: 3px; white-space: pre-wrap;">${ escapeHtml( r.content ) }</div>`;
						}

						html += '</div>';
					} );

					html += '</div>';
				}

				html += `
					<div style="margin-top: 10px;">
						<textarea class="shanuman-va-reply-input" placeholder="Write a reply... (Ctrl+Enter to post)" rows="3" style="width: 100%; box-sizing: border-box; font-size: ${ baseFontSize }; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; resize: none;"></textarea>
						<div style="display: flex; justify-content: flex-end; gap: 6px; margin-top: 8px;">
							<button type="button" class="shanuman-va-submit-reply" style="background: ${ primaryColor }; color: #ffffff; border: none; padding: 6px 14px; border-radius: 5px; font-size: ${ smallFontSize }; font-weight: bold; cursor: pointer;">Reply</button>
						</div>
					</div>
				`;

				form.innerHTML = html;

				const flagBtn = form.querySelector( '.shanuman-va-btn-flag' );
				if ( flagBtn ) {
					flagBtn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						isMutating = true;
						fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/flag`, {
							method: 'POST',
							headers: buildRestHeaders(),
						} )
							.then( ( res ) => res.json() )
							.then( ( resData ) => {
								pinData.priority = resData.priority || ( resData.flagged ? 'high' : 'none' );
								pinData.flagged = Boolean( resData.flagged );
								syncPinPriorityBadge( pin, pinData.priority );
								renderThreadContent();
							} )
							.finally( () => {
								isMutating = false;
							} );
					} );
				}

				const copyBtn = form.querySelector( '.shanuman-va-btn-copy-link' );
				if ( copyBtn ) {
					copyBtn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						const shareUrl = new URL( window.location.href );
						shareUrl.searchParams.set( 'shanuman_va_open_pin', pinData.id );
						const textToCopy = shareUrl.toString();

						const finishCopied = () => {
							copyBtn.textContent = 'Copied!';
							setTimeout( () => {
								copyBtn.textContent = 'Copy Link';
							}, 1800 );
						};
						if ( navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext ) {
							navigator.clipboard.writeText( textToCopy ).then( finishCopied ).catch( () => {
								copyBtn.textContent = 'Copy Failed';
								setTimeout( () => { copyBtn.textContent = 'Copy Link'; }, 1800 );
							} );
						} else {
							try {
								const ta = document.createElement( 'textarea' );
								ta.value = textToCopy;
								ta.setAttribute( 'readonly', '' );
								ta.style.cssText = 'position:fixed;top:-9999px;opacity:0;';
								document.body.appendChild( ta );
								ta.select();
								ta.setSelectionRange( 0, textToCopy.length );
								const ok = document.execCommand( 'copy' );
								document.body.removeChild( ta );
								if ( ok ) {
									finishCopied();
								}
							} catch ( err ) {
								// Fallback silent no-op if clipboard is blocked
							}
						}
					} );
				}

				const approveBtn = form.querySelector( '.shanuman-va-btn-approve' );
				if ( approveBtn ) {
					approveBtn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						approveBtn.disabled = true;
						approveBtn.textContent = 'Approving...';
						isMutating = true;
						fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/approve`, {
							method: 'POST',
							headers: buildRestHeaders(),
						} )
							.then( () => {
								isMutating = false;
								loadExistingPins( false );
							} )
							.catch( () => {
								isMutating = false;
								approveBtn.disabled = false;
								approveBtn.textContent = 'Approve';
							} );
					} );
				}

				const reopenBtn = form.querySelector( '.shanuman-va-btn-reopen' );
				if ( reopenBtn ) {
					reopenBtn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						reopenBtn.disabled = true;
						reopenBtn.textContent = 'Reopening...';
						isMutating = true;
						fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/reopen`, {
							method: 'POST',
							headers: buildRestHeaders(),
						} )
							.then( () => {
								isMutating = false;
								loadExistingPins( false );
							} )
							.catch( () => {
								isMutating = false;
								reopenBtn.disabled = false;
								reopenBtn.textContent = 'Reopen';
							} );
					} );
				}

				const deleteBtn = form.querySelector( '.shanuman-va-btn-delete' );
				if ( deleteBtn ) {
					deleteBtn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						showConfirmModal( {
							title: 'Delete Feedback Thread?',
							message: 'This thread and all of its replies will be permanently removed. This cannot be undone.',
							confirmLabel: 'Delete Thread',
							onConfirm: () => {
								isMutating = true;
								fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }`, {
									method: 'DELETE',
									headers: buildRestHeaders(),
								} )
									.then( () => {
										pin.remove();
										form.remove();
										hideHighlight();
										const idx = activePins.findIndex( ( p ) => p.id === pinData.id );
										if ( idx > -1 ) {
											activePins.splice( idx, 1 );
										}
										updatePinJumpList();
									} )
									.finally( () => {
										isMutating = false;
									} );
							},
						} );
					} );
				}

				form.querySelectorAll( '.shanuman-va-btn-edit-reply' ).forEach( ( btn ) => {
					btn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						editingReplyId = e.currentTarget.dataset.id;
						renderThreadContent();
					} );
				} );

				form.querySelectorAll( '.shanuman-va-btn-cancel-reply-edit' ).forEach( ( btn ) => {
					btn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						editingReplyId = null;
						renderThreadContent();
					} );
				} );

				form.querySelectorAll( '.shanuman-va-btn-save-reply-edit' ).forEach( ( btn ) => {
					btn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						const replyId = e.currentTarget.dataset.id;
						const input = form.querySelector( `.shanuman-va-edit-reply-input[data-id="${ replyId }"]` );
						const newText = input ? input.value.trim() : '';
						if ( ! newText ) {
							return;
						}
						btn.disabled = true;
						btn.textContent = 'Saving...';
						isMutating = true;

						fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/replies/${ encodeURIComponent( replyId ) }`, {
							method: 'POST',
							headers: buildRestHeaders( { 'Content-Type': 'application/json' } ),
							body: JSON.stringify( { reply: newText } ),
						} )
							.then( ( res ) => res.json() )
							.then( ( data ) => {
								if ( data.replies ) {
									pinData.replies = data.replies;
									editingReplyId = null;
									renderThreadContent();
								}
							} )
							.finally( () => {
								isMutating = false;
							} );
					} );
				} );

				form.querySelectorAll( '.shanuman-va-btn-delete-reply' ).forEach( ( btn ) => {
					btn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						const replyId = e.currentTarget.dataset.id;
						showConfirmModal( {
							title: 'Delete Reply?',
							message: 'Are you sure you want to permanently delete this reply?',
							confirmLabel: 'Delete Reply',
							onConfirm: () => {
								isMutating = true;
								fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/replies/${ encodeURIComponent( replyId ) }`, {
									method: 'DELETE',
									headers: buildRestHeaders(),
								} )
									.then( ( res ) => res.json() )
									.then( ( data ) => {
										if ( data.replies ) {
											pinData.replies = data.replies;
											renderThreadContent();
										}
									} )
									.finally( () => {
										isMutating = false;
									} );
							},
						} );
					} );
				} );

				const submitReplyBtn = form.querySelector( '.shanuman-va-submit-reply' );
				const replyTextarea = form.querySelector( '.shanuman-va-reply-input' );
				if ( submitReplyBtn && replyTextarea ) {
					submitReplyBtn.addEventListener( 'click', ( e ) => {
						e.preventDefault();
						e.stopPropagation();
						const replyText = replyTextarea.value.trim();
						if ( ! replyText ) {
							return;
						}
						submitReplyBtn.disabled = true;
						submitReplyBtn.textContent = 'Posting...';
						isMutating = true;

						fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ pinData.id }/replies`, {
							method: 'POST',
							headers: buildRestHeaders( { 'Content-Type': 'application/json' } ),
							body: JSON.stringify( { reply: replyText } ),
						} )
							.then( ( res ) => res.json() )
							.then( ( data ) => {
								if ( data.replies ) {
									pinData.replies = data.replies;
									pinData._replyDraft = '';
									renderThreadContent( { clearReplyDraft: true } );
								}
							} )
							.catch( () => {
								submitReplyBtn.disabled = false;
								submitReplyBtn.textContent = 'Reply';
							} )
							.finally( () => {
								isMutating = false;
							} );
					} );
				}

				if ( replyTextarea ) {
					if ( preservedReplyDraft ) {
						replyTextarea.value = preservedReplyDraft;
					}
					replyTextarea.addEventListener( 'input', () => {
						pinData._replyDraft = replyTextarea.value;
					} );
				}

				bindAutoGrow( replyTextarea, pinData );
				form.querySelectorAll( '.shanuman-va-edit-reply-input' ).forEach( ( editInput ) => {
					if ( preservedEditDraft && editInput.dataset.id === preservedEditDraft.id ) {
						editInput.value = preservedEditDraft.value;
					}
					bindAutoGrow( editInput, pinData );
				} );
				repositionFormForPin( pinData );
			};

			renderThreadContent();

			pin.addEventListener( 'click', ( e ) => {
				e.stopPropagation();
				const isVisible = form.style.display === 'block';
				document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( f ) => {
					f.style.display = 'none';
				} );
				if ( ! isVisible ) {
					form.style.display = 'block';
					markPinAndRepliesSeen( pinData, pin );
					repositionFormForPin( pinData );
					showHighlight( pinData.element );
				} else {
					hideHighlight();
				}
			} );
		} else {
			form.innerHTML = `
				<div style="font-weight: bold; margin-bottom: 6px; font-size: ${ baseFontSize };">New Feedback</div>
				<textarea class="shanuman-va-new-comment" placeholder="Add your comment or suggestion..." rows="3" style="width: 100%; box-sizing: border-box; font-size: ${ baseFontSize }; padding: 6px 8px; border: 1px solid #8c8f94; border-radius: 4px; resize: none;"></textarea>
				<div style="display: flex; justify-content: flex-end; gap: 6px; margin-top: 8px;">
					<button type="button" class="shanuman-va-btn-cancel" style="background: #f0f0f1; color: #2c3338; border: 1px solid #8c8f94; padding: 5px 10px; border-radius: 3px; font-size: ${ smallFontSize }; cursor: pointer;">Cancel</button>
					<button type="button" class="shanuman-va-btn-save" style="background: ${ primaryColor }; color: #ffffff; border: none; padding: 5px 12px; border-radius: 3px; font-size: ${ smallFontSize }; font-weight: bold; cursor: pointer;">Save</button>
				</div>
			`;

			const saveBtn = form.querySelector( '.shanuman-va-btn-save' );
			const cancelBtn = form.querySelector( '.shanuman-va-btn-cancel' );
			const textarea = form.querySelector( '.shanuman-va-new-comment' );

			bindAutoGrow( textarea, pinData );

			cancelBtn.addEventListener( 'click', ( e ) => {
				e.preventDefault();
				e.stopPropagation();
				pin.remove();
				form.remove();
				hideHighlight();
				const idx = activePins.indexOf( pinData );
				if ( idx > -1 ) {
					activePins.splice( idx, 1 );
				}
			} );

			saveBtn.addEventListener( 'click', ( e ) => {
				e.preventDefault();
				e.stopPropagation();
				const comment = textarea.value.trim();
				if ( ! comment ) {
					return;
				}
				saveBtn.disabled = true;
				saveBtn.textContent = 'Saving...';
				isMutating = true;

				const showSaveError = ( msg ) => {
					let errEl = form.querySelector( '.shanuman-va-inline-error' );
					if ( ! errEl ) {
						errEl = document.createElement( 'div' );
						errEl.className = 'shanuman-va-inline-error';
						errEl.style.cssText = 'margin-top:8px;padding:7px 10px;border-radius:6px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:12px;line-height:1.4;';
						textarea.parentNode.insertBefore( errEl, textarea.nextSibling );
					}
					errEl.textContent = msg || 'Could not save comment. Please refresh and try again.';
				};
				const prevErr = form.querySelector( '.shanuman-va-inline-error' );
				if ( prevErr ) {
					prevErr.remove();
				}

				fetch( `${ cfg.restUrl }shanuman-va/v1/annotations`, {
					method: 'POST',
					headers: buildRestHeaders( { 'Content-Type': 'application/json' } ),
					body: JSON.stringify( {
						comment,
						xpath: pinData.xpath,
						percentX: pinData.percentX,
						percentY: pinData.percentY,
						url: window.location.pathname,
						page_title: document.title,
						env: captureEnvironmentMeta(),
					} ),
				} )
					.then( ( res ) =>
						res
							.json()
							.catch( () => ( {} ) )
							.then( ( data ) => {
								if ( ! res.ok || ( data && data.code && ! data.success ) ) {
									const errMsg = ( data && data.message ) ? data.message : `Save failed (HTTP ${ res.status }). Please try again.`;
									throw new Error( errMsg );
								}
								return data;
							} )
					)
					.then( () => {
						pin.remove();
						form.remove();
						hideHighlight();
						const idx = activePins.indexOf( pinData );
						if ( idx > -1 ) {
							activePins.splice( idx, 1 );
						}
						isMutating = false;
						loadExistingPins( false );
					} )
					.catch( ( err ) => {
						isMutating = false;
						saveBtn.disabled = false;
						saveBtn.textContent = 'Save';
						showSaveError( err && err.message ? err.message : 'Network error. Please try again.' );
					} );
			} );

			updateFormPosition( form, x, y );
			if ( textarea ) {
				textarea.focus();
			}
		}

		return pin;
	}

	function loadExistingPins( isInitialLoad = false ) {
		if ( isMutating ) {
			return;
		}
		const hasUnsavedDraft = activePins.some( ( p ) => p.status === 'draft' );
		if ( ! isInitialLoad && hasUnsavedDraft ) {
			return;
		}

		const currentUrl = encodeURIComponent( window.location.pathname );
		const cacheBuster = new Date().getTime();

		const currentlyOpen = activePins.find( ( p ) => p.formNode && p.formNode.style.display === 'block' );
		const openPinId = currentlyOpen ? currentlyOpen.id : null;

		const urlParams = new URLSearchParams( window.location.search );
		const autoOpenId = isInitialLoad ? ( urlParams.get( 'shanuman_va_open_pin' ) || urlParams.get( 'wp_va_open_pin' ) ) : null;
		const fetchResolved = isShowResolved || Boolean( autoOpenId );

		fetch( `${ cfg.restUrl }shanuman-va/v1/annotations?url=${ currentUrl }&show_resolved=${ fetchResolved }&t=${ cacheBuster }`, {
			headers: buildRestHeaders(),
		} )
			.then( ( res ) => res.json() )
			.then( ( data ) => {
				if ( ! Array.isArray( data ) || isMutating ) {
					return;
				}
				if ( ! isInitialLoad && activePins.some( ( p ) => p.status === 'draft' ) ) {
					return;
				}
				// Do not tear down the open form if the user is actively typing inside it
				if ( ! isInitialLoad && document.activeElement && document.activeElement.closest && document.activeElement.closest( '.shanuman-va-pin-form' ) ) {
					return;
				}

				// Re-check which pin is open right now & preserve any unsent reply drafts across syncs
				const currentlyOpenNow = activePins.find( ( p ) => p.formNode && p.formNode.style.display === 'block' );
				const liveOpenPinId = currentlyOpenNow ? currentlyOpenNow.id : openPinId;
				const savedReplyDrafts = {};
				activePins.forEach( ( p ) => {
					const rInp = p.formNode ? p.formNode.querySelector( '.shanuman-va-reply-input' ) : null;
					const draftVal = rInp ? rInp.value : ( p._replyDraft || '' );
					if ( p.id && draftVal ) {
						savedReplyDrafts[ String( p.id ) ] = draftVal;
					}
				} );

				activePins.forEach( ( pin ) => {
					if ( pin.domNode ) {
						pin.domNode.remove();
					}
					if ( pin.formNode ) {
						pin.formNode.remove();
					}
				} );
				activePins.length = 0;
				hideHighlight();

				const orphanList = document.getElementById( 'shanuman-va-orphan-list' );
				const orphanCountEl = document.getElementById( 'shanuman-va-orphan-count' );
				const orphanToggle = document.getElementById( 'shanuman-va-orphan-toggle' );
				if ( orphanList ) {
					orphanList.innerHTML = '';
				}
				let orphanCount = 0;

				data.forEach( ( savedPin ) => {
					let el = null;
					try {
						el = document.evaluate( savedPin.xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null ).singleNodeValue;
					} catch ( e ) {
						el = null;
					}

					if ( ! el ) {
						if ( cfg.orphanRecovery && savedPin.status !== 'approved' ) {
							if ( ! savedPin.orphaned ) {
								fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ savedPin.id }/orphan`, {
									method: 'POST',
									headers: buildRestHeaders(),
								} ).catch( () => {} );
							}
							orphanCount++;
							if ( orphanList ) {
								const oItem = document.createElement( 'div' );
								oItem.style.cssText = `padding: 10px; background: #f8f9fa; border: 1px solid #ddd; margin-bottom: 8px; border-radius: 6px; font-size: ${ smallFontSize }; line-height: 1.4;`;
								const dashLinkHtml = ( cfg.dashboardUrl && ! cfg.isGuest && savedPin.id )
									? `<a href="${ escapeHtml( cfg.dashboardUrl + '&highlight_pin=' + savedPin.id ) }" class="shanuman-va-btn-dashboard" title="Open this lost pin in WP Admin Dashboard" style="color: ${ primaryColor }; text-decoration: none; font-weight: 600; font-size: ${ smallFontSize };">Dashboard &rarr;</a>`
									: '';
								oItem.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:2px;"><strong style="color:#1d2327;">Pin #${ escapeHtml( savedPin.id ) }</strong>${ dashLinkHtml }</div><span style="color:#646970;">Element missing from page.</span><div style="margin-top:6px; color:#2c3338;">${ escapeHtml( savedPin.comment ) }</div>`;
								orphanList.appendChild( oItem );
							}
						}
						return;
					}

					if ( cfg.orphanRecovery && savedPin.orphaned ) {
						fetch( `${ cfg.restUrl }shanuman-va/v1/annotations/${ savedPin.id }/heal`, {
							method: 'POST',
							headers: buildRestHeaders(),
						} ).catch( () => {} );
					}

					const r = el.getBoundingClientRect();
					const absX = r.left + window.scrollX + ( r.width * ( parseFloat( savedPin.percentX ) / 100 ) );
					const absY = r.top + window.scrollY + ( r.height * ( parseFloat( savedPin.percentY ) / 100 ) );
					const pinData = { ...savedPin, element: el, domNode: null, formNode: null, _replyDraft: savedReplyDrafts[ String( savedPin.id ) ] || '' };
					pinData.domNode = renderTemporaryPin( absX, absY, pinData );
					activePins.push( pinData );

					if ( liveOpenPinId && parseInt( savedPin.id, 10 ) === parseInt( liveOpenPinId, 10 ) ) {
						pinData.formNode.style.display = 'block';
						updateFormPosition( pinData.formNode, absX, absY );
						showHighlight( pinData.element );
					}
				} );

				if ( orphanCountEl ) {
					orphanCountEl.textContent = String( orphanCount );
				}
				if ( orphanToggle ) {
					orphanToggle.style.display = ( cfg.orphanRecovery && orphanCount > 0 && isOverlayVisible ) ? 'block' : 'none';
					if ( isInitialLoad && cfg.orphanRecovery && orphanCount > 0 && urlParams.get( 'shanuman_va_open_orphans' ) === '1' ) {
						const drawerEl = document.getElementById( 'shanuman-va-orphan-drawer' );
						if ( drawerEl && drawerEl.style.right !== '0px' ) {
							orphanToggle.click();
						}
						try {
							const cleanUrl = new URL( window.location.href );
							cleanUrl.searchParams.delete( 'shanuman_va_open_orphans' );
							window.history.replaceState( {}, document.title, cleanUrl.pathname + ( cleanUrl.search ? cleanUrl.search : '' ) + cleanUrl.hash );
						} catch ( e ) {}
					}
				}
				updatePinJumpList();

				// Deep-link auto-open: snap scroll first so window.scrollY is accurate before collision detection
				if ( autoOpenId ) {
					const targetPin = activePins.find( ( p ) => parseInt( p.id, 10 ) === parseInt( autoOpenId, 10 ) );
					if ( targetPin && targetPin.domNode && targetPin.formNode && targetPin.element ) {
						targetPin.element.scrollIntoView( { behavior: 'auto', block: 'center' } );

						window.requestAnimationFrame( () => {
							document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( f ) => {
								f.style.display = 'none';
							} );
							targetPin.formNode.style.display = 'block';
							markPinAndRepliesSeen( targetPin, targetPin.domNode );

							const elRect = targetPin.element.getBoundingClientRect();
							const absX = elRect.left + window.scrollX + ( elRect.width * ( parseFloat( targetPin.percentX ) / 100 ) );
							const absY = elRect.top + window.scrollY + ( elRect.height * ( parseFloat( targetPin.percentY ) / 100 ) );
							const origin = getBodyOffset();

							targetPin.domNode.style.left = `${ Math.round( absX - origin.x - halfPin ) }px`;
							targetPin.domNode.style.top = `${ Math.round( absY - origin.y - pinSize ) }px`;
							updateFormPosition( targetPin.formNode, absX, absY );
							showHighlight( targetPin.element );
						} );

						try {
							const cleanUrl = new URL( window.location.href );
							cleanUrl.searchParams.delete( 'shanuman_va_open_pin' );
							cleanUrl.searchParams.delete( 'wp_va_open_pin' );
							window.history.replaceState( {}, document.title, cleanUrl.pathname + ( cleanUrl.search ? cleanUrl.search : '' ) + cleanUrl.hash );
						} catch ( e ) {}
					}
				}
			} )
			.catch( ( err ) => console.error( 'Error loading annotations:', err ) );
	}

	function createBottomRightToolbar() {
		if ( document.getElementById( 'shanuman-va-bottom-right-toolbar' ) ) {
			return;
		}
		const dock = ensureToolbarDock();
		const tb = document.createElement( 'div' );
		tb.id = 'shanuman-va-bottom-right-toolbar';
		tb.style.cssText = 'display: flex; gap: 10px; align-items: center;';

		const resolvedBtn = document.createElement( 'button' );
		resolvedBtn.id = 'shanuman-va-resolved-btn';
		resolvedBtn.textContent = 'Show Approved';
		resolvedBtn.style.cssText = 'background: #1d2327; color: #ffffff; border: none; border-radius: 20px; padding: 10px 16px; font-weight: bold; font-size: 13px; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.25);';
		resolvedBtn.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
			isShowResolved = ! isShowResolved;
			resolvedBtn.textContent = isShowResolved ? 'Hide Approved' : 'Show Approved';
			resolvedBtn.style.backgroundColor = isShowResolved ? accentColor : '#1d2327';
			loadExistingPins( false );
		} );

		const toggleBtn = document.createElement( 'button' );
		toggleBtn.id = 'shanuman-va-toggle-btn';
		toggleBtn.textContent = 'Add Comment';
		toggleBtn.title = 'Add Comment (Shortcut: N)';
		toggleBtn.style.cssText = `background: ${ primaryColor }; color: #ffffff; border: none; border-radius: 20px; padding: 10px 18px; font-weight: bold; font-size: 13px; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.3);`;
		toggleBtn.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
			isAnnotating = ! isAnnotating;
			if ( isAnnotating ) {
				if ( isDimBackgroundActive ) {
					deactivateDimMode();
				}
				toggleBtn.textContent = 'Exit Commenting';
				toggleBtn.style.backgroundColor = attentionColor;
				document.body.classList.add( 'shanuman-va-is-annotating' );
			} else {
				exitAnnotatingMode();
			}
		} );

		tb.appendChild( resolvedBtn );
		tb.appendChild( toggleBtn );
		dock.appendChild( tb );
	}

	function jumpToPagePin( pinId ) {
		const targetPin = activePins.find( ( p ) => parseInt( p.id, 10 ) === parseInt( pinId, 10 ) );
		if ( ! targetPin || ! targetPin.element || ! targetPin.domNode || ! targetPin.formNode ) {
			return;
		}
		const pop = document.getElementById( 'shanuman-va-pin-jump-popover' );
		if ( pop ) {
			pop.style.display = 'none';
		}
		targetPin.element.scrollIntoView( { behavior: 'smooth', block: 'center' } );
		setTimeout( () => {
			document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( f ) => {
				f.style.display = 'none';
			} );
			targetPin.formNode.style.display = 'block';
			markPinAndRepliesSeen( targetPin, targetPin.domNode );
			const elRect = targetPin.element.getBoundingClientRect();
			const absX = elRect.left + window.scrollX + ( elRect.width * ( parseFloat( targetPin.percentX ) / 100 ) );
			const absY = elRect.top + window.scrollY + ( elRect.height * ( parseFloat( targetPin.percentY ) / 100 ) );
			const origin = getBodyOffset();
			targetPin.domNode.style.left = `${ Math.round( absX - origin.x - halfPin ) }px`;
			targetPin.domNode.style.top = `${ Math.round( absY - origin.y - pinSize ) }px`;
			updateFormPosition( targetPin.formNode, absX, absY );
			showHighlight( targetPin.element );
		}, 260 );
	}

	function updatePinJumpList() {
		const jumpBtn = document.getElementById( 'shanuman-va-pin-jump-btn' );
		const pop = document.getElementById( 'shanuman-va-pin-jump-popover' );
		if ( ! jumpBtn || ! pop ) {
			return;
		}
		const savedPins = activePins.filter( ( p ) => p.status !== 'draft' );
		const openCount = savedPins.filter( ( p ) => p.status !== 'approved' ).length;
		const totalShown = savedPins.length;

		if ( totalShown === 0 ) {
			jumpBtn.textContent = '0 Pins';
			jumpBtn.style.opacity = '0.82';
			pop.innerHTML = '<div style="padding: 12px; color: #64748b; font-size: 12px; text-align: center;">No pins on this page yet. Press <strong>N</strong> or click <strong>Add Comment</strong> to drop one.</div>';
			return;
		}

		jumpBtn.style.opacity = '1';
		if ( isShowResolved && totalShown > openCount ) {
			jumpBtn.textContent = `${ totalShown } Pins (${ openCount } Open) \u25BE`;
		} else {
			jumpBtn.textContent = `${ openCount } Open ${ openCount === 1 ? 'Pin' : 'Pins' } \u25BE`;
		}

		const rowsHtml = savedPins.map( ( p ) => {
			const pri = getPinPriority( p );
			const isApprovedPin = p.status === 'approved';
			const priDot = pri !== 'none'
				? `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${ isApprovedPin ? '#94a3b8' : getPriorityColor( pri ) };opacity:${ isApprovedPin ? '0.75' : '1' };flex-shrink:0;" title="${ isApprovedPin ? `Archived priority: ${ getPriorityLabel( pri ) }` : `Priority: ${ getPriorityLabel( pri ) }` }"></span>`
				: '';
			const statusColor = p.status === 'approved' ? accentColor : ( p.status === 'reopened' ? reopenColor : primaryColor );
			const statusLabel = p.status === 'approved' ? 'Approved' : ( p.status === 'reopened' ? 'Reopened' : 'Open' );
			const snippet = String( p.comment || '' ).replace( /\s+/g, ' ' ).trim();
			const shortSnippet = snippet.length > 68 ? `${ snippet.slice( 0, 68 ) }\u2026` : snippet;

			return `<button type="button" class="shanuman-va-jump-item" data-jump-pin-id="${ escapeHtml( p.id ) }" style="display:block;width:100%;box-sizing:border-box;margin:0;text-align:left;background:#ffffff;border:none;border-bottom:1px solid #f1f5f9;padding:9px 12px;cursor:pointer;font-family:inherit;overflow:hidden;">
				<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;font-size:11.5px;color:#64748b;min-width:0;">
					<span style="display:inline-flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ priDot }<strong style="color:#0f172a;flex-shrink:0;">#${ escapeHtml( p.id ) }</strong><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${ escapeHtml( p.author_name || 'Reviewer' ) }</span></span>
					<span style="background:${ statusColor }1a;color:${ statusColor };padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;flex-shrink:0;">${ statusLabel }</span>
				</div>
				<div style="font-size:12.5px;color:#334155;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ escapeHtml( shortSnippet ) }</div>
			</button>`;
		} ).join( '' );

		pop.innerHTML = `<div style="padding:8px 12px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:11.5px;font-weight:700;color:#334155;display:flex;justify-content:space-between;align-items:center;"><span>Pins on This Page (${ totalShown })</span><span style="font-weight:500;color:#64748b;">Click to jump</span></div>${ rowsHtml }`;

		pop.querySelectorAll( '.shanuman-va-jump-item' ).forEach( ( itemBtn ) => {
			itemBtn.addEventListener( 'mouseenter', () => {
				itemBtn.style.background = '#f8fafc';
			} );
			itemBtn.addEventListener( 'mouseleave', () => {
				itemBtn.style.background = '#ffffff';
			} );
			itemBtn.addEventListener( 'click', ( e ) => {
				e.preventDefault();
				e.stopPropagation();
				jumpToPagePin( itemBtn.getAttribute( 'data-jump-pin-id' ) );
			} );
		} );
	}

	function createBottomLeftToolbar() {
		if ( document.getElementById( 'shanuman-va-bottom-left-toolbar' ) ) {
			return;
		}
		const dock = ensureToolbarDock();
		const tb = document.createElement( 'div' );
		tb.id = 'shanuman-va-bottom-left-toolbar';
		tb.style.cssText = 'display: flex; gap: 10px; align-items: center;';

		const mastBtn = document.createElement( 'button' );
		mastBtn.id = 'shanuman-va-master-toggle';
		mastBtn.textContent = 'Hide Annotations';
		mastBtn.title = 'Toggle Annotations (Shortcut: Shift+H)';
		mastBtn.style.cssText = 'background: #1d2327; color: #ffffff; border: none; border-radius: 20px; padding: 10px 16px; font-weight: bold; font-size: 13px; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.25);';

		const dimBtn = document.createElement( 'button' );
		dimBtn.id = 'shanuman-va-dim-btn';
		dimBtn.textContent = 'Focus Mode On';
		dimBtn.title = 'Toggle Focus Mode (Shortcut: F)';
		dimBtn.style.cssText = 'background: #1d2327; color: #ffffff; border: none; border-radius: 20px; padding: 10px 16px; font-weight: bold; font-size: 13px; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.25);';

		const jumpBtn = document.createElement( 'button' );
		jumpBtn.id = 'shanuman-va-pin-jump-btn';
		jumpBtn.textContent = 'Pins \u25BE';
		jumpBtn.title = 'Jump to any pin on this page';
		jumpBtn.style.cssText = 'background: #ffffff; color: #1d2327; border: 1px solid #cbd5e1; border-radius: 20px; padding: 9px 14px; font-weight: 700; font-size: 12.5px; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.18);';

		const jumpPop = document.createElement( 'div' );
		jumpPop.id = 'shanuman-va-pin-jump-popover';
		jumpPop.style.cssText = 'display: none; position: fixed; bottom: 68px; left: 20px; width: min(320px, calc(100vw - 24px)); max-height: 55vh; overflow-y: auto; overflow-x: hidden; box-sizing: border-box; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; box-shadow: 0 12px 30px rgba(15,23,42,0.2); z-index: 999999; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';
		jumpPop.addEventListener( 'click', ( e ) => e.stopPropagation() );
		document.body.appendChild( jumpPop );

		jumpBtn.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
			const isOpen = jumpPop.style.display === 'block';
			if ( ! isOpen ) {
				updatePinJumpList();
				const dockEl = document.getElementById( 'shanuman-va-toolbar-dock' );
				const dockH = dockEl ? Math.ceil( dockEl.getBoundingClientRect().height ) : 44;
				const isMobileVp = ( document.documentElement.clientWidth || window.innerWidth ) <= 540;
				jumpPop.style.bottom = `${ dockH + ( isMobileVp ? 18 : 28 ) }px`;
			}
			jumpPop.style.display = isOpen ? 'none' : 'block';
		} );

		mastBtn.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
			isOverlayVisible = ! isOverlayVisible;
			mastBtn.textContent = isOverlayVisible ? 'Hide Annotations' : 'Show Annotations';

			const dockEl  = document.getElementById( 'shanuman-va-toolbar-dock' );
			const rightTb = document.getElementById( 'shanuman-va-bottom-right-toolbar' );
			if ( dockEl ) {
				dockEl.classList.toggle( 'shanuman-va-hidden', ! isOverlayVisible );
			}
			if ( rightTb ) {
				rightTb.style.setProperty( 'display', isOverlayVisible ? 'flex' : 'none', 'important' );
			}
			dimBtn.style.display = isOverlayVisible ? 'inline-block' : 'none';
			jumpBtn.style.display = isOverlayVisible ? 'inline-block' : 'none';
			if ( ! isOverlayVisible ) {
				jumpPop.style.display = 'none';
			}

			document.querySelectorAll( '.shanuman-va-pin' ).forEach( ( p ) => {
				p.style.display = isOverlayVisible ? 'block' : 'none';
			} );

			if ( ! isOverlayVisible ) {
				exitAnnotatingMode();
				document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( f ) => {
					f.style.display = 'none';
				} );
				deactivateDimMode();
			}
		} );

		dimBtn.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
			toggleDimBackdrop( ! isDimBackgroundActive );
			if ( isDimBackgroundActive && isAnnotating ) {
				exitAnnotatingMode();
			}
			dimBtn.textContent = isDimBackgroundActive ? 'Focus Mode Off' : 'Focus Mode On';
			dimBtn.style.backgroundColor = isDimBackgroundActive ? primaryColor : '#1d2327';
		} );

		tb.appendChild( mastBtn );
		tb.appendChild( dimBtn );
		tb.appendChild( jumpBtn );
		dock.insertBefore( tb, dock.firstChild );
	}

	function createOrphanDrawer() {
		if ( ! cfg.orphanRecovery || document.getElementById( 'shanuman-va-orphan-drawer' ) ) {
			return;
		}
		const getDrawerWidth = () => {
			const vpW = document.documentElement.clientWidth || window.innerWidth;
			return vpW <= 600 ? Math.min( 260, Math.max( 200, vpW - 96 ) ) : 280;
		};
		const initW = getDrawerWidth();
		const drawer = document.createElement( 'div' );
		drawer.id = 'shanuman-va-orphan-drawer';
		drawer.style.cssText = `position: fixed; right: -${ initW + 40 }px; top: 100px; width: ${ initW }px; max-height: 70vh; overflow-y: auto; background: #fff; border-left: 4px solid ${ attentionColor }; box-shadow: -2px 0 10px rgba(0,0,0,0.1); transition: right 0.3s ease; z-index: 999995; padding: 15px; border-radius: 8px 0 0 8px; box-sizing: border-box;`;

		const header = document.createElement( 'div' );
		header.style.cssText = 'display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #ddd; padding-bottom: 8px; margin-bottom: 10px;';
		header.innerHTML = `<strong style="font-size: ${ baseFontSize }; color: ${ attentionColor };">Lost &amp; Found</strong><span id="shanuman-va-orphan-count" style="background: ${ attentionColor }; color: #fff; padding: 2px 6px; border-radius: 10px; font-size: 11px; font-weight: bold;">0</span>`;

		const list = document.createElement( 'div' );
		list.id = 'shanuman-va-orphan-list';

		const toggleBtn = document.createElement( 'button' );
		toggleBtn.id = 'shanuman-va-orphan-toggle';
		toggleBtn.innerHTML = '&#9888; Lost Pins';
		toggleBtn.style.cssText = `position: fixed; right: 0; top: 115px; background: ${ attentionColor }; color: #fff; border: none; padding: 8px 12px; border-radius: 8px 0 0 8px; cursor: pointer; z-index: 999996; font-weight: bold; box-shadow: -2px 0 5px rgba(0,0,0,0.2); transition: right 0.3s ease; display: none; font-size: ${ smallFontSize };`;

		let isOpen = false;
		toggleBtn.addEventListener( 'click', ( e ) => {
			e.stopPropagation();
			const w = getDrawerWidth();
			drawer.style.width = `${ w }px`;
			isOpen = ! isOpen;
			drawer.style.right = isOpen ? '0' : `-${ w + 40 }px`;
			toggleBtn.style.right = isOpen ? `${ w }px` : '0';
		} );

		drawer.appendChild( header );
		drawer.appendChild( list );
		document.body.appendChild( drawer );
		document.body.appendChild( toggleBtn );
	}

	// Capture-phase click handler to drop new pins cleanly even over links/buttons
	document.addEventListener( 'click', ( e ) => {
		if ( ! isAnnotating ) {
			return;
		}
		if (
			e.target.closest( '#shanuman-va-bottom-left-toolbar' ) ||
			e.target.closest( '#shanuman-va-bottom-right-toolbar' ) ||
			e.target.closest( '#shanuman-va-pin-jump-popover' ) ||
			e.target.closest( '#shanuman-va-orphan-drawer' ) ||
			e.target.closest( '#shanuman-va-orphan-toggle' ) ||
			e.target.closest( '.shanuman-va-pin' ) ||
			e.target.closest( '.shanuman-va-pin-form' )
		) {
			return;
		}

		e.preventDefault();
		e.stopPropagation();
		e.stopImmediatePropagation();

		document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( f ) => {
			f.style.display = 'none';
		} );

		const target = e.target;
		const rect = target.getBoundingClientRect();
		const relativeX = rect.width ? ( ( e.clientX - rect.left ) / rect.width ) * 100 : 50;
		const relativeY = rect.height ? ( ( e.clientY - rect.top ) / rect.height ) * 100 : 50;

		const pinData = {
			xpath: getXPath( target ),
			percentX: relativeX.toFixed( 2 ),
			percentY: relativeY.toFixed( 2 ),
			element: target,
			domNode: null,
			formNode: null,
			comment: '',
			status: 'draft',
		};

		showHighlight( target );
		pinData.domNode = renderTemporaryPin( e.pageX, e.pageY, pinData );
		activePins.push( pinData );
		exitAnnotatingMode();
		showHighlight( target );
	}, true );

	// Outside-click handler keeps forms persistent until explicitly clicking away
	document.addEventListener( 'click', ( e ) => {
		if (
			e.target.closest( '.shanuman-va-pin' ) ||
			e.target.closest( '.shanuman-va-pin-form' ) ||
			e.target.closest( '#shanuman-va-bottom-left-toolbar' ) ||
			e.target.closest( '#shanuman-va-bottom-right-toolbar' ) ||
			e.target.closest( '#shanuman-va-pin-jump-popover' )
		) {
			return;
		}
		const pop = document.getElementById( 'shanuman-va-pin-jump-popover' );
		if ( pop ) {
			pop.style.display = 'none';
		}
		document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( form ) => {
			const parentPin = activePins.find( ( p ) => p.formNode === form );
			if ( parentPin && parentPin.status !== 'draft' ) {
				form.style.display = 'none';
			}
		} );
		if ( ! activePins.some( ( p ) => p.status === 'draft' ) ) {
			hideHighlight();
		}
	} );

	// Keyboard ergonomics: Esc to cancel/close, Ctrl/Cmd+Enter to submit, N / Shift+H / F shortcuts
	document.addEventListener( 'keydown', ( e ) => {
		if ( ( e.ctrlKey || e.metaKey ) && 'Enter' === e.key ) {
			const activeEl = document.activeElement;
			if ( ! activeEl ) {
				return;
			}
			const form = activeEl.closest( '.shanuman-va-pin-form' );
			if ( ! form ) {
				return;
			}

			if ( activeEl.matches( '.shanuman-va-new-comment' ) ) {
				const saveBtn = form.querySelector( '.shanuman-va-btn-save' );
				if ( saveBtn && ! saveBtn.disabled ) {
					e.preventDefault();
					saveBtn.click();
				}
			} else if ( activeEl.matches( '.shanuman-va-reply-input' ) ) {
				const replyBtn = form.querySelector( '.shanuman-va-submit-reply' );
				if ( replyBtn && ! replyBtn.disabled ) {
					e.preventDefault();
					replyBtn.click();
				}
			} else if ( activeEl.matches( '.shanuman-va-edit-reply-input' ) ) {
				const replyId = activeEl.dataset.id;
				const editSaveBtn = replyId ? form.querySelector( `.shanuman-va-btn-save-reply-edit[data-id="${ replyId }"]` ) : null;
				if ( editSaveBtn && ! editSaveBtn.disabled ) {
					e.preventDefault();
					editSaveBtn.click();
				}
			}
			return;
		}

		if ( 'Escape' === e.key ) {
			const pop = document.getElementById( 'shanuman-va-pin-jump-popover' );
			if ( pop && pop.style.display === 'block' ) {
				pop.style.display = 'none';
				return;
			}
			if ( isAnnotating ) {
				exitAnnotatingMode();
				return;
			}
			document.querySelectorAll( '.shanuman-va-pin-form' ).forEach( ( f ) => {
				f.style.display = 'none';
			} );
			hideHighlight();
			if ( isDimBackgroundActive ) {
				deactivateDimMode();
			}
			return;
		}

		// Power-user shortcuts (strictly ignored when typing inside any form control)
		if ( e.ctrlKey || e.metaKey || e.altKey || isTypingTarget( e.target ) ) {
			return;
		}

		if ( e.shiftKey && 'H' === e.key.toUpperCase() ) {
			const mastBtn = document.getElementById( 'shanuman-va-master-toggle' );
			if ( mastBtn ) {
				e.preventDefault();
				mastBtn.click();
			}
		} else if ( ! e.shiftKey && 'n' === e.key.toLowerCase() && isOverlayVisible ) {
			const toggleBtn = document.getElementById( 'shanuman-va-toggle-btn' );
			if ( toggleBtn ) {
				e.preventDefault();
				toggleBtn.click();
			}
		} else if ( ! e.shiftKey && 'f' === e.key.toLowerCase() && isOverlayVisible ) {
			const dimBtn = document.getElementById( 'shanuman-va-dim-btn' );
			if ( dimBtn ) {
				e.preventDefault();
				dimBtn.click();
			}
		}
	} );

	// Debounced resize & layout-shift handler (keeps pins anchored across resizes & lazy-loaded images e.g. Smush Pro)
	let resizeTimeout;
	function scheduleRepositionActivePins() {
		clearTimeout( resizeTimeout );
		resizeTimeout = setTimeout( () => {
			if ( ! activePins.length ) {
				return;
			}
			const origin = getBodyOffset();
			activePins.forEach( ( p ) => {
				if ( ! p.element || ! p.domNode || ! p.formNode ) {
					return;
				}
				const r = p.element.getBoundingClientRect();
				const absX = r.left + window.scrollX + ( r.width * ( parseFloat( p.percentX ) / 100 ) );
				const absY = r.top + window.scrollY + ( r.height * ( parseFloat( p.percentY ) / 100 ) );

				p.domNode.style.left = `${ Math.round( absX - origin.x - halfPin ) }px`;
				p.domNode.style.top = `${ Math.round( absY - origin.y - pinSize ) }px`;

				if ( p.formNode.style.display === 'block' ) {
					updateFormPosition( p.formNode, absX, absY );
					showHighlight( p.element );
				}
			} );
		}, 150 );
	}
	window.addEventListener( 'resize', scheduleRepositionActivePins );
	if ( typeof window.ResizeObserver === 'function' && document.body ) {
		const layoutObserver = new window.ResizeObserver( scheduleRepositionActivePins );
		layoutObserver.observe( document.body );
	}

	createBottomRightToolbar();
	createBottomLeftToolbar();
	createOrphanDrawer();
	loadExistingPins( true );

	window.addEventListener( 'focus', () => {
		// Ignore focus events triggered by clicking directly on a pin/popup in an unfocused tab or iframe
		if ( Date.now() - lastPointerDownOnPin < 400 ) {
			return;
		}
		setTimeout( () => {
			if ( Date.now() - lastPointerDownOnPin < 400 ) {
				return;
			}
			loadExistingPins( false );
		}, 150 );
	} );
	document.addEventListener( 'visibilitychange', () => {
		if ( document.visibilityState === 'visible' ) {
			loadExistingPins( false );
		}
	} );
} )();