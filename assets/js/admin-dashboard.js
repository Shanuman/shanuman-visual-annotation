/* global shanumanVaConfig, wp, window, document */
( function( wp ) {
	const { useState, useEffect, useCallback } = wp.element;

	const normalizePriority = ( pin ) => {
		const raw = String( ( pin && pin.priority ) || '' ).toLowerCase();
		if ( raw === 'high' || raw === 'medium' || raw === 'low' ) {
			return raw;
		}
		return pin && pin.flagged ? 'high' : 'none';
	};

	const nextPriority = ( current ) => {
		if ( current === 'none' ) return 'high';
		if ( current === 'high' ) return 'medium';
		if ( current === 'medium' ) return 'low';
		return 'none';
	};

	const getPriorityMeta = ( priority ) => {
		const alertColor = shanumanVaConfig.attentionColor || '#d63638';
		const reopenColor = shanumanVaConfig.reopenColor || '#f56e28';
		const accentColor = shanumanVaConfig.accentColor || '#46b450';
		if ( priority === 'high' ) {
			return { color: alertColor, label: 'High Priority', title: 'Priority: High — Click for Medium' };
		}
		if ( priority === 'medium' ) {
			return { color: reopenColor, label: 'Medium Priority', title: 'Priority: Medium — Click for Low' };
		}
		if ( priority === 'low' ) {
			return { color: accentColor, label: 'Low Priority', title: 'Priority: Low — Click to Clear' };
		}
		return { color: '#94a3b8', label: '', title: 'Set Priority: High' };
	};

	// Reusable 3-Level Priority Flag Component (None -> High Red -> Medium Orange -> Low Green -> None)
	const FlagIcon = ( { priority, onClick, showPill, archived } ) => {
		const level = priority || 'none';
		const meta = getPriorityMeta( level );
		const isFlagged = level !== 'none';

		if ( archived ) {
			if ( ! isFlagged ) {
				return null;
			}
			const mutedSvg = wp.element.createElement(
				'svg',
				{
					viewBox: '0 0 24 24',
					width: '12',
					height: '12',
					stroke: meta.color,
					strokeWidth: '2',
					fill: 'none',
					strokeLinecap: 'round',
					strokeLinejoin: 'round',
					'aria-hidden': 'true',
					style: { verticalAlign: 'middle', flexShrink: 0, opacity: 0.78 },
				},
				wp.element.createElement( 'path', { d: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z' } ),
				wp.element.createElement( 'line', { x1: '4', y1: '22', x2: '4', y2: '15' } )
			);
			return wp.element.createElement(
				'span',
				{
					title: `Archived priority: ${ meta.label } (Reopen thread to change)`,
					className: 'shanuman-va-badge shanuman-va-badge-priority-archived',
				},
				mutedSvg,
				wp.element.createElement( 'span', { className: 'shanuman-va-priority-label' }, meta.label )
			);
		}

		const svg = wp.element.createElement(
			'svg',
			{
				viewBox: '0 0 24 24',
				width: '12',
				height: '12',
				stroke: isFlagged ? '#ffffff' : 'currentColor',
				strokeWidth: '2',
				fill: isFlagged ? '#ffffff' : 'none',
				strokeLinecap: 'round',
				strokeLinejoin: 'round',
				'aria-hidden': 'true',
				style: { verticalAlign: 'middle', transition: 'all 0.2s ease', flexShrink: 0 },
			},
			wp.element.createElement( 'path', { d: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z' } ),
			wp.element.createElement( 'line', { x1: '4', y1: '22', x2: '4', y2: '15' } )
		);

		if ( showPill ) {
			return wp.element.createElement(
				'button',
				{
					type: 'button',
					title: meta.title,
					onClick: onClick,
					className: `shanuman-va-badge shanuman-va-badge-clickable ${ isFlagged ? 'shanuman-va-badge-priority-set' : 'shanuman-va-badge-priority-empty' }`,
					style: isFlagged
						? {
								backgroundColor: meta.color,
								borderColor: meta.color,
								color: '#ffffff',
						  }
						: undefined,
				},
				svg,
				wp.element.createElement( 'span', { className: 'shanuman-va-priority-label' }, isFlagged ? meta.label : 'Set Priority' )
			);
		}

		return wp.element.createElement(
			'span',
			{
				title: meta.title,
				onClick: onClick,
				style: {
					display: 'inline-flex',
					alignItems: 'center',
					gap: '5px',
					cursor: onClick ? 'pointer' : 'default',
					color: meta.color,
				},
			},
			svg
		);
	};

	// Reusable Device / Viewport / Browser Context Badge
	const EnvBadge = ( { env } ) => {
		if ( ! env || typeof env !== 'object' ) {
			return null;
		}
		const parts = [ env.device, env.viewport, env.browser ].filter( Boolean );
		if ( ! parts.length ) {
			return null;
		}
		const isMobile = String( env.device || '' ).toLowerCase() === 'mobile';
		const icon = isMobile
			? wp.element.createElement(
					'svg',
					{
						viewBox: '0 0 24 24',
						width: '12',
						height: '12',
						stroke: 'currentColor',
						strokeWidth: '2',
						fill: 'none',
						strokeLinecap: 'round',
						strokeLinejoin: 'round',
						'aria-hidden': 'true',
					},
					wp.element.createElement( 'rect', { x: '6', y: '2', width: '12', height: '20', rx: '2', ry: '2' } ),
					wp.element.createElement( 'line', { x1: '12', y1: '18', x2: '12.01', y2: '18' } )
			  )
			: wp.element.createElement(
					'svg',
					{
						viewBox: '0 0 24 24',
						width: '12',
						height: '12',
						stroke: 'currentColor',
						strokeWidth: '2',
						fill: 'none',
						strokeLinecap: 'round',
						strokeLinejoin: 'round',
						'aria-hidden': 'true',
					},
					wp.element.createElement( 'rect', { x: '2', y: '3', width: '20', height: '14', rx: '2', ry: '2' } ),
					wp.element.createElement( 'line', { x1: '8', y1: '21', x2: '16', y2: '21' } ),
					wp.element.createElement( 'line', { x1: '12', y1: '17', x2: '12', y2: '21' } )
			  );
		const tooltip = [ env.os ? `OS: ${ env.os }` : '', env.browser ? `Browser: ${ env.browser }` : '', env.viewport ? `Viewport: ${ env.viewport }` : '' ]
			.filter( Boolean )
			.join( ' · ' );
		return wp.element.createElement(
			'span',
			{
				className: 'shanuman-va-badge shanuman-va-badge-env',
				title: tooltip || 'Captured browser context',
			},
			icon,
			parts.join( ' · ' )
		);
	};

	// Helper to format raw URLs into concise readable page names for card pills & dropdown
	const formatPageName = ( url, pageTitle ) => {
		if ( pageTitle && pageTitle.trim() !== '' ) {
			return pageTitle.split( ' – ' )[ 0 ].split( ' — ' )[ 0 ].split( ' | ' )[ 0 ].trim();
		}
		if ( ! url || url === '/' ) {
			return 'Home Page';
		}
		const cleanUrl = url.replace( /^\/|\/$/g, '' );
		return cleanUrl.split( /[/-]/ ).map( ( word ) => word.charAt( 0 ).toUpperCase() + word.slice( 1 ) ).join( ' ' );
	};

	// Main Admin Dashboard Component (Flat Stream + Clickable KPI Filters + Per-Card Page Badge)
	const AdminDashboard = () => {
		const [ pins, setPins ] = useState( [] );
		const [ loading, setLoading ] = useState( true );
		const [ replyText, setReplyText ] = useState( {} );
		const [ editingReplyId, setEditingReplyId ] = useState( null );
		const [ editReplyText, setEditReplyText ] = useState( '' );
		const initialTabParam = new URLSearchParams( window.location.search ).get( 'tab' );
		const initialTab = [ 'pending', 'resolved', 'unread', 'flagged' ].includes( initialTabParam ) ? initialTabParam : 'pending';
		const [ activeTab, setActiveTab ] = useState( initialTab );
		const [ selectedPage, setSelectedPage ] = useState( 'all' );
		const [ searchQuery, setSearchQuery ] = useState( '' );
		const [ highlightedPinId, setHighlightedPinId ] = useState( null );
		const [ focusedPinId, setFocusedPinId ] = useState( null );
		const [ hasHandledDeepLink, setHasHandledDeepLink ] = useState( false );
		const [ submittingReply, setSubmittingReply ] = useState( {} );
		const [ fadingOutId, setFadingOutId ] = useState( null );
		const [ copiedPinId, setCopiedPinId ] = useState( null );
		const [ confirmModal, setConfirmModal ] = useState( null );

		useEffect( () => {
			if ( ! confirmModal ) return;
			const onKey = ( e ) => {
				if ( e.key === 'Escape' ) {
					setConfirmModal( null );
				}
			};
			window.addEventListener( 'keydown', onKey );
			return () => window.removeEventListener( 'keydown', onKey );
		}, [ confirmModal ] );

		const alertColor = shanumanVaConfig.attentionColor || '#d63638';
		const primaryColor = shanumanVaConfig.buttonColor || '#2271b1';
		const accentColor = shanumanVaConfig.accentColor || '#46b450';
		const reopenColor = shanumanVaConfig.reopenColor || '#f56e28';

		// Fetch all annotation threads from the REST API
		const loadPins = useCallback( () => {
			fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations?context=admin&show_resolved=true`, {
				headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
			} )
				.then( ( res ) => res.json() )
				.then( ( data ) => {
					setPins( Array.isArray( data ) ? data : [] );
					setLoading( false );
				} )
				.catch( ( err ) => {
					console.error( 'Error fetching annotations:', err );
					setLoading( false );
				} );
		}, [] );

		useEffect( () => {
			loadPins();
			const handleFocus = () => loadPins();
			const handleVisibility = () => {
				if ( document.visibilityState === 'visible' ) {
					loadPins();
				}
			};
			window.addEventListener( 'focus', handleFocus );
			document.addEventListener( 'visibilitychange', handleVisibility );
			return () => {
				window.removeEventListener( 'focus', handleFocus );
				document.removeEventListener( 'visibilitychange', handleVisibility );
			};
		}, [ loadPins ] );

		// Handle ?highlight_pin=ID deep-link from frontend pin form (Editors & Admins)
		useEffect( () => {
			if ( loading || hasHandledDeepLink || ! pins.length ) return;
			const params = new URLSearchParams( window.location.search );
			const targetId = parseInt( params.get( 'highlight_pin' ) || '0', 10 );
			setHasHandledDeepLink( true );
			if ( ! targetId ) return;

			const match = pins.find( ( p ) => parseInt( p.id, 10 ) === targetId );
			if ( ! match ) return;

			setSelectedPage( match.url || '/' );
			setActiveTab( match.status === 'approved' ? 'resolved' : 'pending' );
			setFocusedPinId( targetId );
			setHighlightedPinId( targetId );

			setTimeout( () => {
				const card = document.getElementById( `shanuman-va-card-${ targetId }` );
				if ( card ) {
					card.scrollIntoView( { behavior: 'smooth', block: 'center' } );
				}
			}, 120 );

			setTimeout( () => {
				setHighlightedPinId( null );
			}, 3400 );

			try {
				const cleanUrl = new URL( window.location.href );
				cleanUrl.searchParams.delete( 'highlight_pin' );
				window.history.replaceState( {}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash );
			} catch ( e ) {}
		}, [ loading, hasHandledDeepLink, pins ] );

		const handleAction = ( id, action ) => {
			if ( action === 'DELETE' ) {
				setConfirmModal( {
					title: 'Delete Feedback Thread?',
					message: 'This thread and all of its replies will be permanently removed. This cannot be undone.',
					confirmLabel: 'Delete Thread',
					onConfirm: () => {
						setConfirmModal( null );
						fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ id }`, {
							method: 'DELETE',
							headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
						} ).then( () => loadPins() );
					},
				} );
				return;
			}

			if ( action === 'approve' || action === 'reopen' ) {
				setFadingOutId( id );
				setTimeout( () => {
					fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ id }/${ action }`, {
						method: 'POST',
						headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
					} ).then( () => {
						setFadingOutId( null );
						loadPins();
					} );
				}, 240 );
				return;
			}

			fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ id }${ action !== 'DELETE' ? '/' + action : '' }`, {
				method: action === 'DELETE' ? 'DELETE' : 'POST',
				headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
			} ).then( () => loadPins() );
		};

		const handleCopyPinLink = ( pin ) => {
			const rawPath = pin.url || '/';
			const sep = rawPath.includes( '?' ) ? '&' : '?';
			const fullUrl = `${ window.location.origin }${ rawPath }${ sep }shanuman_va_open_pin=${ pin.id }`;
			const markCopied = () => {
				setCopiedPinId( pin.id );
				setTimeout( () => {
					setCopiedPinId( ( cur ) => ( cur === pin.id ? null : cur ) );
				}, 1800 );
			};
			if ( window.navigator && window.navigator.clipboard && window.navigator.clipboard.writeText ) {
				window.navigator.clipboard.writeText( fullUrl ).then( markCopied ).catch( () => {
					window.prompt( 'Copy Pin Link:', fullUrl );
				} );
			} else {
				window.prompt( 'Copy Pin Link:', fullUrl );
			}
		};

		const handleToggleFlag = ( id ) => {
			setPins( ( prev ) =>
				prev.map( ( p ) => {
					if ( p.id !== id ) return p;
					const next = nextPriority( normalizePriority( p ) );
					return { ...p, priority: next, flagged: next !== 'none' };
				} )
			);
			fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ id }/flag`, {
				method: 'POST',
				headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
			} )
				.then( ( res ) => res.json() )
				.then( ( resData ) => {
					if ( resData && typeof resData.priority === 'string' ) {
						setPins( ( prev ) =>
							prev.map( ( p ) => ( p.id === id ? { ...p, priority: resData.priority, flagged: Boolean( resData.flagged ) } : p ) )
						);
					}
				} )
				.catch( () => loadPins() );
		};

		const handleBulkDeleteVisible = () => {
			if ( ! filteredPins.length ) return;
			const targets = filteredPins.slice();
			const scopeText = selectedPage === 'all' ? `all ${ targets.length } visible` : `all ${ targets.length } visible on ${ selectedPage }`;
			setConfirmModal( {
				title: `Delete ${ targets.length } Feedback ${ targets.length === 1 ? 'Thread' : 'Threads' }?`,
				message: `Permanently delete ${ scopeText } thread(s) and their replies? This action cannot be undone.`,
				confirmLabel: `Delete (${ targets.length })`,
				onConfirm: () => {
					setConfirmModal( null );
					Promise.all(
						targets.map( ( p ) =>
							fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ p.id }`, {
								method: 'DELETE',
								headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
							} )
						)
					).then( () => loadPins() );
				},
			} );
		};

		const handleReply = ( id ) => {
			const text = replyText[ id ] || '';
			if ( ! text.trim() ) return;
			setSubmittingReply( ( prev ) => ( { ...prev, [ id ]: true } ) );
			fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ id }/replies`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': shanumanVaConfig.nonce,
				},
				body: JSON.stringify( { reply: text } ),
			} )
				.then( () => {
					setReplyText( ( prev ) => ( { ...prev, [ id ]: '' } ) );
					setSubmittingReply( ( prev ) => ( { ...prev, [ id ]: false } ) );
					loadPins();
				} )
				.catch( () => {
					setSubmittingReply( ( prev ) => ( { ...prev, [ id ]: false } ) );
				} );
		};

		const handleSaveEdit = ( pinId, replyId ) => {
			if ( ! editReplyText.trim() ) return;
			fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ pinId }/replies/${ replyId }`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': shanumanVaConfig.nonce,
				},
				body: JSON.stringify( { reply: editReplyText } ),
			} )
				.then( ( res ) => res.json() )
				.then( ( data ) => {
					if ( data.replies ) {
						setEditingReplyId( null );
						loadPins();
					}
				} );
		};

		const handleDeleteReply = ( pinId, replyId ) => {
			setConfirmModal( {
				title: 'Delete Reply?',
				message: 'Are you sure you want to permanently delete this reply?',
				confirmLabel: 'Delete Reply',
				onConfirm: () => {
					setConfirmModal( null );
					fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ pinId }/replies/${ replyId }`, {
						method: 'DELETE',
						headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
					} )
						.then( ( res ) => res.json() )
						.then( ( data ) => {
							if ( data.replies ) {
								loadPins();
							}
						} );
				},
			} );
		};

		const commitReadState = ( pinId, updater, willClearCardInUnread ) => {
			if ( activeTab === 'unread' && willClearCardInUnread ) {
				setFadingOutId( pinId );
				setTimeout( () => {
					setPins( updater );
					setFadingOutId( null );
				}, 280 );
				return;
			}
			setPins( updater );
		};

		const handleMarkPinRead = ( pin, isUnread ) => {
			if ( ! isUnread ) return;
			const pinId = pin.id;
			const currentUserId = parseInt( shanumanVaConfig.currentUserId, 10 );
			const hasOtherUnreadReplies = ( pin.replies || [] ).some(
				( r ) => parseInt( r.user_id, 10 ) !== currentUserId && ! ( Array.isArray( r.seen_by ) ? r.seen_by : [] ).includes( currentUserId )
			);
			fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ pinId }/seen`, {
				method: 'POST',
				headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
			} ).catch( () => {} );
			commitReadState(
				pinId,
				( prev ) => prev.map( ( p ) => ( p.id === pinId ? { ...p, seen_by: [ ...( p.seen_by || [] ), currentUserId ] } : p ) ),
				! hasOtherUnreadReplies
			);
		};

		const handleMarkReplyRead = ( pin, replyId, isUnread ) => {
			if ( ! isUnread ) return;
			const pinId = pin.id;
			const currentUserId = parseInt( shanumanVaConfig.currentUserId, 10 );
			const isPinAuthor = currentUserId === parseInt( pin.author_id, 10 );
			const pinSeenBy = Array.isArray( pin.seen_by ) ? pin.seen_by : [];
			const parentStillUnread = ! isPinAuthor && ! pinSeenBy.includes( currentUserId ) && pin.status === 'saved';
			const otherRepliesUnread = ( pin.replies || [] ).some(
				( r ) => r.id !== replyId && parseInt( r.user_id, 10 ) !== currentUserId && ! ( Array.isArray( r.seen_by ) ? r.seen_by : [] ).includes( currentUserId )
			);
			fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ pinId }/replies/${ replyId }/seen`, {
				method: 'POST',
				headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
			} ).catch( () => {} );
			commitReadState(
				pinId,
				( prev ) =>
					prev.map( ( p ) =>
						p.id === pinId
							? {
									...p,
									replies: p.replies.map( ( r ) => ( r.id === replyId ? { ...r, seen_by: [ ...( r.seen_by || [] ), currentUserId ] } : r ) ),
							  }
							: p
					),
				! parentStillUnread && ! otherRepliesUnread
			);
		};

		const handleMarkThreadRead = ( pin ) => {
			const pinId = pin.id;
			const currentUserId = parseInt( shanumanVaConfig.currentUserId, 10 );
			const isPinAuthor = currentUserId === parseInt( pin.author_id, 10 );
			const pinSeenBy = Array.isArray( pin.seen_by ) ? pin.seen_by : [];
			const parentUnread = ! isPinAuthor && ! pinSeenBy.includes( currentUserId ) && pin.status === 'saved';
			const unreadReplies = ( pin.replies || [] ).filter(
				( r ) => parseInt( r.user_id, 10 ) !== currentUserId && ! ( Array.isArray( r.seen_by ) ? r.seen_by : [] ).includes( currentUserId )
			);
			if ( ! parentUnread && ! unreadReplies.length ) return;

			if ( parentUnread ) {
				fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ pinId }/seen`, {
					method: 'POST',
					headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
				} ).catch( () => {} );
			}
			unreadReplies.forEach( ( r ) => {
				fetch( `${ shanumanVaConfig.restUrl }shanuman-va/v1/annotations/${ pinId }/replies/${ r.id }/seen`, {
					method: 'POST',
					headers: { 'X-WP-Nonce': shanumanVaConfig.nonce },
				} ).catch( () => {} );
			} );

			commitReadState(
				pinId,
				( prev ) =>
					prev.map( ( p ) => {
						if ( p.id !== pinId ) return p;
						const nextSeen = Array.isArray( p.seen_by ) ? ( p.seen_by.includes( currentUserId ) ? p.seen_by : [ ...p.seen_by, currentUserId ] ) : [ currentUserId ];
						const nextReplies = ( p.replies || [] ).map( ( r ) => {
							const rSeen = Array.isArray( r.seen_by ) ? r.seen_by : [];
							return rSeen.includes( currentUserId ) ? r : { ...r, seen_by: [ ...rSeen, currentUserId ] };
						} );
						return { ...p, seen_by: nextSeen, replies: nextReplies };
					} ),
				true
			);
		};

		const isPinUnreadForUser = ( p ) => {
			const currentUserId = parseInt( shanumanVaConfig.currentUserId, 10 );
			const isPinAuthor = currentUserId === parseInt( p.author_id, 10 );
			const pinSeenBy = Array.isArray( p.seen_by ) ? p.seen_by : [];
			const parentUnread = ! isPinAuthor && ! pinSeenBy.includes( currentUserId ) && p.status === 'saved';
			const replyUnread = ( p.replies || [] ).some(
				( r ) => parseInt( r.user_id, 10 ) !== currentUserId && ! ( Array.isArray( r.seen_by ) ? r.seen_by : [] ).includes( currentUserId )
			);
			return parentUnread || replyUnread;
		};

		const totalPending = pins.filter( ( p ) => p.status !== 'approved' ).length;
		const totalResolved = pins.filter( ( p ) => p.status === 'approved' ).length;
		const totalFlagged = pins.filter( ( p ) => p.status !== 'approved' && normalizePriority( p ) !== 'none' ).length;

		let totalUnread = 0;
		pins.forEach( ( p ) => {
			const currentUserId = parseInt( shanumanVaConfig.currentUserId, 10 );
			const isPinAuthor = currentUserId === parseInt( p.author_id, 10 );
			const pinSeenBy = Array.isArray( p.seen_by ) ? p.seen_by : [];

			if ( ! isPinAuthor && ! pinSeenBy.includes( currentUserId ) && p.status === 'saved' ) {
				totalUnread++;
			}

			( p.replies || [] ).forEach( ( r ) => {
				if ( parseInt( r.user_id, 10 ) !== currentUserId && ! ( Array.isArray( r.seen_by ) ? r.seen_by : [] ).includes( currentUserId ) ) {
					totalUnread++;
				}
			} );
		} );

		// Build unique page options for optional toolbar page filter
		const pageMap = {};
		pins.forEach( ( p ) => {
			const url = p.url || '/';
			if ( ! pageMap[ url ] ) {
				pageMap[ url ] = formatPageName( url, p.page_title );
			}
		} );
		const pageOptions = Object.keys( pageMap );

		const priorityRank = { high: 3, medium: 2, low: 1, none: 0 };
		const normalizedQuery = searchQuery.trim().toLowerCase();
		const filteredPins = pins
			.filter( ( pin ) => {
				if ( selectedPage !== 'all' && ( pin.url || '/' ) !== selectedPage ) {
					return false;
				}
				if ( normalizedQuery !== '' ) {
					const pageName = formatPageName( pin.url, pin.page_title );
					const replyBlob = ( pin.replies || [] )
						.map( ( r ) => `${ r.author_name || '' } ${ r.content || '' }` )
						.join( ' ' );
					const envBlob = pin.env && typeof pin.env === 'object'
						? `${ pin.env.device || '' } ${ pin.env.viewport || '' } ${ pin.env.browser || '' } ${ pin.env.os || '' }`
						: '';
					const haystack = `#${ pin.id } ${ pin.author_name || '' } ${ pin.comment || '' } ${ pageName } ${ pin.url || '' } ${ replyBlob } ${ envBlob }`.toLowerCase();
					if ( ! haystack.includes( normalizedQuery ) ) {
						return false;
					}
				}
				if ( activeTab === 'resolved' ) return pin.status === 'approved';
				if ( activeTab === 'unread' ) return isPinUnreadForUser( pin );
				if ( activeTab === 'flagged' ) return pin.status !== 'approved' && normalizePriority( pin ) !== 'none';
				return pin.status !== 'approved';
			} )
			.sort( ( a, b ) => {
				if ( focusedPinId !== null ) {
					const aFocus = parseInt( a.id, 10 ) === focusedPinId ? 1 : 0;
					const bFocus = parseInt( b.id, 10 ) === focusedPinId ? 1 : 0;
					if ( aFocus !== bFocus ) return bFocus - aFocus;
				}
				if ( activeTab === 'flagged' ) {
					return priorityRank[ normalizePriority( b ) ] - priorityRank[ normalizePriority( a ) ];
				}
				return 0;
			} );

		const selectFilter = ( filterKey ) => {
			const nextFilter = activeTab === filterKey && ( filterKey === 'unread' || filterKey === 'flagged' ) ? 'pending' : filterKey;
			setFocusedPinId( null );
			setActiveTab( nextFilter );
		};

		const emptyLabels = {
			pending: 'pending',
			resolved: 'approved',
			unread: 'unread',
			flagged: 'flagged',
		};

		if ( loading ) {
			return wp.element.createElement( 'div', { className: 'shanuman-va-empty-state' }, 'Loading feedback threads...' );
		}

		return wp.element.createElement(
			'div',
			{ className: 'shanuman-va-dashboard' },
			confirmModal &&
				wp.element.createElement(
					'div',
					{
						className: 'shanuman-va-modal-backdrop',
						role: 'dialog',
						'aria-modal': 'true',
						'aria-labelledby': 'shanuman-va-modal-title',
						onClick: () => setConfirmModal( null ),
					},
					wp.element.createElement(
						'div',
						{
							className: 'shanuman-va-modal-card',
							onClick: ( e ) => e.stopPropagation(),
						},
						wp.element.createElement(
							'div',
							{ className: 'shanuman-va-modal-head' },
							wp.element.createElement(
								'span',
								{ className: 'shanuman-va-modal-icon', 'aria-hidden': 'true' },
								wp.element.createElement(
									'svg',
									{
										viewBox: '0 0 24 24',
										width: '18',
										height: '18',
										stroke: 'currentColor',
										strokeWidth: '2',
										fill: 'none',
										strokeLinecap: 'round',
										strokeLinejoin: 'round',
									},
									wp.element.createElement( 'path', { d: 'M3 6h18' } ),
									wp.element.createElement( 'path', { d: 'M8 6V4h8v2' } ),
									wp.element.createElement( 'path', { d: 'M19 6l-1 14H6L5 6' } )
								)
							),
							wp.element.createElement( 'h3', { id: 'shanuman-va-modal-title' }, confirmModal.title )
						),
						wp.element.createElement( 'p', { className: 'shanuman-va-modal-msg' }, confirmModal.message ),
						wp.element.createElement(
							'div',
							{ className: 'shanuman-va-modal-actions' },
							wp.element.createElement(
								'button',
								{
									type: 'button',
									className: 'shanuman-va-btn',
									onClick: () => setConfirmModal( null ),
								},
								'Cancel'
							),
							wp.element.createElement(
								'button',
								{
									type: 'button',
									className: 'shanuman-va-btn shanuman-va-btn-danger-solid',
									onClick: confirmModal.onConfirm,
									autoFocus: true,
								},
								confirmModal.confirmLabel || 'Delete'
							)
						)
					)
				),
			// 4-Card Clickable KPI Filter Strip (aligned 1-to-1 with filter tabs below)
			wp.element.createElement(
				'div',
				{ className: 'shanuman-va-kpi-grid' },
				wp.element.createElement(
					'button',
					{
						type: 'button',
						className: `shanuman-va-kpi-card ${ activeTab === 'pending' ? 'is-active' : '' }`,
						style: activeTab === 'pending' ? { borderColor: primaryColor } : {},
						onClick: () => selectFilter( 'pending' ),
						title: 'Filter by pending pins',
					},
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-num', style: { color: primaryColor } }, totalPending ),
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-label' }, 'Pending Pins' )
				),
				wp.element.createElement(
					'button',
					{
						type: 'button',
						className: `shanuman-va-kpi-card ${ activeTab === 'resolved' ? 'is-active' : '' }`,
						style: activeTab === 'resolved' ? { borderColor: accentColor } : {},
						onClick: () => selectFilter( 'resolved' ),
						title: 'Filter by approved pins',
					},
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-num', style: { color: accentColor } }, totalResolved ),
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-label' }, 'Approved' )
				),
				wp.element.createElement(
					'button',
					{
						type: 'button',
						className: `shanuman-va-kpi-card ${ activeTab === 'unread' ? 'is-active' : '' }`,
						style: activeTab === 'unread' ? { borderColor: alertColor } : {},
						onClick: () => selectFilter( 'unread' ),
						title: 'Filter by unread feedback',
					},
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-num', style: { color: totalUnread > 0 ? alertColor : '#0f172a' } }, totalUnread ),
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-label' }, 'Unread Items' )
				),
				wp.element.createElement(
					'button',
					{
						type: 'button',
						className: `shanuman-va-kpi-card ${ activeTab === 'flagged' ? 'is-active' : '' }`,
						style: activeTab === 'flagged' ? { borderColor: alertColor } : {},
						onClick: () => selectFilter( 'flagged' ),
						title: 'Filter by flagged priority (High → Low)',
					},
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-num', style: { color: totalFlagged > 0 ? alertColor : '#0f172a' } }, totalFlagged ),
					wp.element.createElement( 'span', { className: 'shanuman-va-kpi-label' }, 'Flagged Priority' )
				)
			),

			// Toolbar: Status Tabs + Page Dropdown Filter + Admin Bulk Delete
			wp.element.createElement(
				'div',
				{ className: 'shanuman-va-toolbar' },
				wp.element.createElement(
					'div',
					{ className: 'shanuman-va-tab-group' },
					wp.element.createElement(
						'button',
						{
							type: 'button',
							className: `shanuman-va-tab-btn ${ activeTab === 'pending' ? 'is-active' : '' }`,
							onClick: () => selectFilter( 'pending' ),
						},
						`Pending (${ totalPending })`
					),
					wp.element.createElement(
						'button',
						{
							type: 'button',
							className: `shanuman-va-tab-btn ${ activeTab === 'resolved' ? 'is-active' : '' }`,
							onClick: () => selectFilter( 'resolved' ),
						},
						`Approved (${ totalResolved })`
					),
					wp.element.createElement(
						'button',
						{
							type: 'button',
							className: `shanuman-va-tab-btn ${ activeTab === 'unread' ? 'is-active' : '' }`,
							onClick: () => selectFilter( 'unread' ),
						},
						`Unread (${ totalUnread })`
					),
					wp.element.createElement(
						'button',
						{
							type: 'button',
							className: `shanuman-va-tab-btn ${ activeTab === 'flagged' ? 'is-active' : '' }`,
							onClick: () => selectFilter( 'flagged' ),
						},
						`Flagged (${ totalFlagged })`
					)
				),
				wp.element.createElement(
					'div',
					{ className: 'shanuman-va-tool-actions' },
					wp.element.createElement(
						'div',
						{ className: 'shanuman-va-search-wrap' },
						wp.element.createElement( 'input', {
							type: 'search',
							className: 'shanuman-va-search-input',
							placeholder: 'Search feedback, replies, or authors...',
							value: searchQuery,
							onChange: ( e ) => setSearchQuery( e.target.value ),
							'aria-label': 'Search annotations',
						} ),
						searchQuery &&
							wp.element.createElement(
								'button',
								{
									type: 'button',
									className: 'shanuman-va-search-clear',
									onClick: () => setSearchQuery( '' ),
									title: 'Clear search',
									'aria-label': 'Clear search',
								},
								'\u00D7'
							)
					),
					pageOptions.length > 1 &&
						wp.element.createElement(
							'select',
							{
								className: 'shanuman-va-select',
								value: selectedPage,
								onChange: ( e ) => setSelectedPage( e.target.value ),
								'aria-label': 'Filter annotations by page',
							},
							wp.element.createElement( 'option', { value: 'all' }, 'All Pages' ),
							pageOptions.map( ( url ) =>
								wp.element.createElement( 'option', { key: url, value: url }, pageMap[ url ] )
							)
						),
					shanumanVaConfig.isAdmin &&
						filteredPins.length > 0 &&
						wp.element.createElement(
							'button',
							{
								type: 'button',
								className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-danger',
								onClick: handleBulkDeleteVisible,
							},
							`Bulk Delete (${ filteredPins.length })`
						)
				)
			),

			// Flat Card Stream with Page Name Badge on Every Card
			filteredPins.length === 0
				? wp.element.createElement(
						'div',
						{ className: 'shanuman-va-empty-state' },
						normalizedQuery
							? `No ${ emptyLabels[ activeTab ] || activeTab } annotations match "${ searchQuery.trim() }".`
							: `No ${ emptyLabels[ activeTab ] || activeTab } annotations found${ selectedPage !== 'all' ? ' on this page' : '' }.`
				  )
				: wp.element.createElement(
						'div',
						{ className: 'shanuman-va-cards-stream' },
						filteredPins.map( ( pin ) => {
							const currentUserId = parseInt( shanumanVaConfig.currentUserId, 10 );
							const isApproved = pin.status === 'approved';
							const isReopened = pin.status === 'reopened';
							const isAuthor = currentUserId > 0 && currentUserId === parseInt( pin.author_id, 10 );
							const canDelete = shanumanVaConfig.isAdmin || isAuthor;

							const pinSeenBy = Array.isArray( pin.seen_by ) ? pin.seen_by : [];
							const isPinUnread = ! isAuthor && ! pinSeenBy.includes( currentUserId ) && pin.status === 'saved';
							const pageLabel = formatPageName( pin.url, pin.page_title );

							let borderColor = primaryColor;
							let statusBadgeClass = 'shanuman-va-badge-open';
							let statusLabel = 'Open';
							if ( isApproved ) {
								borderColor = accentColor;
								statusBadgeClass = 'shanuman-va-badge-approved';
								statusLabel = 'Approved';
							} else if ( isReopened ) {
								borderColor = reopenColor;
								statusBadgeClass = 'shanuman-va-badge-reopened';
								statusLabel = 'Reopened';
							} else if ( isPinUnread ) {
								borderColor = alertColor;
							}

							const isPosting = submittingReply[ pin.id ] || false;
							const isFading = fadingOutId === pin.id;
							const isHighlighted = highlightedPinId !== null && parseInt( pin.id, 10 ) === highlightedPinId;

							return wp.element.createElement(
								'div',
								{
									key: pin.id,
									id: `shanuman-va-card-${ pin.id }`,
									className: `shanuman-va-thread-item ${ isFading ? 'fade-out' : '' } ${ isHighlighted ? 'is-highlighted' : '' }`,
									style: { borderLeftColor: borderColor },
								},
								wp.element.createElement(
									'div',
									{ className: 'shanuman-va-pin-header' },
									wp.element.createElement(
										'div',
										{ className: 'shanuman-va-pin-meta-stack' },
										wp.element.createElement(
											'div',
											{ className: 'shanuman-va-pin-meta' },
											wp.element.createElement( 'strong', null, `Pin #${ pin.id }` ),
											wp.element.createElement(
												'span',
												{
													className: 'shanuman-va-badge shanuman-va-badge-page',
													title: `Page URL: ${ pin.url || '/' }`,
												},
												`Page: ${ pageLabel }`
											),
											wp.element.createElement( 'span', { className: `shanuman-va-badge ${ statusBadgeClass }` }, statusLabel ),
											wp.element.createElement( FlagIcon, { priority: normalizePriority( pin ), showPill: true, archived: isApproved, onClick: isApproved ? undefined : () => handleToggleFlag( pin.id ) } ),
											wp.element.createElement( EnvBadge, { env: pin.env } )
										),
										wp.element.createElement(
											'div',
											{ className: 'shanuman-va-pin-submeta' },
											wp.element.createElement( 'span', { className: 'shanuman-va-pin-author' }, pin.author_name || 'Reviewer' ),
											wp.element.createElement( 'span', null, '\u2022' ),
											wp.element.createElement( 'span', null, pin.date ),
											isPinUnread &&
												wp.element.createElement(
													'button',
													{
														type: 'button',
														title: 'Click to mark as read',
														onClick: () => handleMarkPinRead( pin, isPinUnread ),
														className: 'shanuman-va-badge shanuman-va-badge-alert shanuman-va-badge-clickable',
													},
													'New Feedback'
												),
											pin.orphaned &&
												wp.element.createElement( 'span', { className: 'shanuman-va-badge shanuman-va-badge-orphan' }, 'Element Deleted' )
										)
									),
									wp.element.createElement(
										'div',
										{ className: 'shanuman-va-pin-actions' },
										isPinUnreadForUser( pin ) &&
											wp.element.createElement(
												'button',
												{
													type: 'button',
													className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-mark-read',
													onClick: () => handleMarkThreadRead( pin ),
													title: 'Mark this thread as read',
												},
												'Mark Read'
											),
										! isApproved &&
											! pin.orphaned &&
											wp.element.createElement(
												'a',
												{
													href: ( pin.url || '/' ) + ( ( pin.url || '/' ).includes( '?' ) ? '&' : '?' ) + 'shanuman_va_open_pin=' + pin.id,
													className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-outline-primary',
												},
												'View Pin'
											),
										! isApproved &&
											pin.orphaned &&
											wp.element.createElement(
												'a',
												{
													href: ( pin.url || '/' ) + ( ( pin.url || '/' ).includes( '?' ) ? '&' : '?' ) + 'shanuman_va_open_orphans=1',
													className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-outline-primary',
													title: 'Open this page and slide open the Lost & Found drawer',
												},
												'View Page'
											),
										! pin.orphaned &&
											wp.element.createElement(
												'button',
												{
													type: 'button',
													className: 'shanuman-va-btn shanuman-va-btn-sm',
													onClick: () => handleCopyPinLink( pin ),
													title: 'Copy direct link to this pin',
												},
												copiedPinId === pin.id ? 'Copied!' : 'Copy Link'
											),
										! isApproved &&
											wp.element.createElement(
												'button',
												{
													type: 'button',
													className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-outline-approved',
													onClick: () => handleAction( pin.id, 'approve' ),
												},
												'\u2713 Approve'
											),
										isApproved &&
											wp.element.createElement(
												'button',
												{
													type: 'button',
													className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-reopen',
													onClick: () => handleAction( pin.id, 'reopen' ),
												},
												'Reopen'
											),
										canDelete &&
											wp.element.createElement(
												'button',
												{
													type: 'button',
													className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-danger',
													onClick: () => handleAction( pin.id, 'DELETE' ),
												},
												'Delete'
											)
									)
								),
								wp.element.createElement(
									'p',
									{ className: 'shanuman-va-pin-comment', style: { fontWeight: isPinUnread ? '600' : '400' } },
									pin.comment
								),
								pin.replies &&
									pin.replies.length > 0 &&
									wp.element.createElement(
										'div',
										{ className: 'shanuman-va-replies-list', style: { borderLeftColor: borderColor } },
										pin.replies.map( ( r ) => {
											const isReplyAuthor = parseInt( r.user_id, 10 ) === currentUserId;
											const canDeleteReply = isReplyAuthor || shanumanVaConfig.isAdmin;
											const isEditing = editingReplyId === r.id;
											const isUnread = ! isReplyAuthor && ! ( r.seen_by || [] ).includes( currentUserId );
											const showBadge = isUnread || r.is_edited;
											const badgeColor = isUnread ? alertColor : '#64748b';

											return wp.element.createElement(
												'div',
												{ key: r.id, className: 'shanuman-va-reply-item' },
												wp.element.createElement(
													'div',
													{ className: 'shanuman-va-reply-header' },
													wp.element.createElement(
														'div',
														{ className: 'shanuman-va-reply-meta' },
														wp.element.createElement( 'strong', null, r.author_name ),
														wp.element.createElement( 'span', null, `\u2022 ${ r.date }` ),
														showBadge &&
															wp.element.createElement(
																isUnread ? 'button' : 'span',
																{
																	type: isUnread ? 'button' : undefined,
																	title: r.is_edited
																		? `Original: ${ r.original_content }${ isUnread ? ' (Click to mark as read)' : '' }`
																		: 'Click to mark as read',
																	onClick: isUnread ? () => handleMarkReplyRead( pin, r.id, isUnread ) : undefined,
																	style: {
																		background: 'transparent',
																		border: 'none',
																		padding: 0,
																		color: badgeColor,
																		cursor: isUnread ? 'pointer' : 'help',
																		display: 'inline-flex',
																		alignItems: 'center',
																		gap: '4px',
																		fontSize: 'inherit',
																		fontFamily: 'inherit',
																		fontWeight: isUnread ? '700' : '600',
																	},
																},
																`\u2022 ${ isUnread && ! r.is_edited ? 'New' : 'Edited' }`,
																wp.element.createElement(
																	'span',
																	{
																		style: {
																			display: 'inline-flex',
																			justifyContent: 'center',
																			alignItems: 'center',
																			width: '15px',
																			height: '15px',
																			background: badgeColor,
																			color: '#fff',
																			borderRadius: '50%',
																			fontSize: '10px',
																			fontWeight: '700',
																		},
																	},
																	isUnread && ! r.is_edited ? '!' : 'i'
																)
															)
													),
													! isEditing &&
														wp.element.createElement(
															'div',
															{ style: { display: 'flex', gap: '6px' } },
															isReplyAuthor &&
																wp.element.createElement(
																	'button',
																	{
																		type: 'button',
																		className: 'shanuman-va-btn shanuman-va-btn-sm',
																		onClick: () => {
																			setEditingReplyId( r.id );
																			setEditReplyText( r.content );
																		},
																	},
																	'Edit'
																),
															canDeleteReply &&
																wp.element.createElement(
																	'button',
																	{
																		type: 'button',
																		className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-danger',
																		onClick: () => handleDeleteReply( pin.id, r.id ),
																	},
																	'Delete'
																)
														)
												),
												isEditing
													? wp.element.createElement(
															'div',
															{ style: { marginTop: '6px' } },
															wp.element.createElement( 'textarea', {
																className: 'shanuman-va-textarea',
																value: editReplyText,
																onChange: ( e ) => setEditReplyText( e.target.value ),
																rows: 2,
															} ),
															wp.element.createElement(
																'div',
																{ style: { display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '6px' } },
																wp.element.createElement(
																	'button',
																	{
																		type: 'button',
																		className: 'shanuman-va-btn shanuman-va-btn-sm',
																		onClick: () => {
																			setEditingReplyId( null );
																			setEditReplyText( '' );
																		},
																	},
																	'Cancel'
																),
																wp.element.createElement(
																	'button',
																	{
																		type: 'button',
																		className: 'shanuman-va-btn shanuman-va-btn-sm shanuman-va-btn-primary',
																		onClick: () => handleSaveEdit( pin.id, r.id ),
																	},
																	'Save Reply'
																)
															)
													  )
													: wp.element.createElement(
															'div',
															{ className: 'shanuman-va-reply-text', style: { fontWeight: isUnread ? '600' : '400' } },
															r.content
													  )
											);
										} )
									),
								wp.element.createElement(
									'div',
									{ className: 'shanuman-va-reply-composer' },
									wp.element.createElement( 'textarea', {
										className: 'shanuman-va-textarea shanuman-va-reply-input-inline',
										value: replyText[ pin.id ] || '',
										onChange: ( e ) => {
											const el = e.target;
											el.style.height = '38px';
											if ( el.scrollHeight > 38 ) {
												el.style.height = `${ Math.min( el.scrollHeight, 140 ) }px`;
											}
											setReplyText( { ...replyText, [ pin.id ]: el.value } );
										},
										onKeyDown: ( e ) => {
											if ( e.key === 'Enter' && ! e.shiftKey ) {
												e.preventDefault();
												if ( ! isPosting ) {
													handleReply( pin.id );
												}
											}
										},
										placeholder: 'Write a reply...',
										rows: 1,
									} ),
									wp.element.createElement(
										'button',
										{
											type: 'button',
											disabled: isPosting,
											className: 'shanuman-va-btn shanuman-va-btn-primary shanuman-va-btn-post-reply',
											style: { opacity: isPosting ? 0.6 : 1 },
											onClick: () => handleReply( pin.id ),
										},
										isPosting ? 'Posting...' : 'Post Reply'
									)
								)
							);
						} )
				  )
		);
	};

	const rootNode = document.getElementById( 'shanuman-va-admin-app' );
	if ( rootNode ) {
		wp.element.render( wp.element.createElement( AdminDashboard ), rootNode );
	}
} )( wp );
