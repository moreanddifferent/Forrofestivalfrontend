import { useState } from 'react';
import { festivals } from '../data/festivals';
import { Festival } from '../types/festival';
import { Navigation } from '../components/Navigation';

// ---- Adapters ----

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  // Portugal
  Cascais: { lat: 38.7, lng: -9.4 }, Lisbon: { lat: 38.7, lng: -9.1 }, Porto: { lat: 41.2, lng: -8.6 },
  // Spain
  Barcelona: { lat: 41.4, lng: 2.2 }, Madrid: { lat: 40.4, lng: -3.7 }, Seville: { lat: 37.4, lng: -6.0 },
  // France
  Paris: { lat: 48.9, lng: 2.4 }, Lyon: { lat: 45.7, lng: 4.8 }, Chamonix: { lat: 45.9, lng: 6.9 }, Bordeaux: { lat: 44.8, lng: -0.6 },
  // Germany
  Berlin: { lat: 52.5, lng: 13.4 }, Hamburg: { lat: 53.6, lng: 10.0 }, Munich: { lat: 48.1, lng: 11.6 }, Frankfurt: { lat: 50.1, lng: 8.7 }, Cologne: { lat: 50.9, lng: 6.9 }, Landshut: { lat: 48.5, lng: 12.2 },
  // Netherlands
  Amsterdam: { lat: 52.4, lng: 4.9 }, Rotterdam: { lat: 51.9, lng: 4.5 },
  // Belgium
  Brussels: { lat: 50.9, lng: 4.4 },
  // UK
  London: { lat: 51.5, lng: -0.1 }, Bristol: { lat: 51.5, lng: -2.6 },
  // Italy
  Rome: { lat: 41.9, lng: 12.5 }, Milan: { lat: 45.5, lng: 9.2 }, Florence: { lat: 43.8, lng: 11.3 },
  // Scandinavia
  Stockholm: { lat: 59.3, lng: 18.1 }, Copenhagen: { lat: 55.7, lng: 12.6 }, Oslo: { lat: 59.9, lng: 10.8 },
  // Other
  Pisa: { lat: 43.7, lng: 10.4 },
};

const CATEGORY_TO_LOCTYPE: Record<string, 'sea' | 'countryside' | 'urban' | 'mountain'> = {
  coastal: 'sea',
  city: 'urban',
  intimate: 'countryside',
  'big-gathering': 'urban',
};

function getCoords(f: Festival) {
  return CITY_COORDS[f.location] ?? CITY_COORDS[f.country] ?? { lat: 48.9, lng: 2.4 };
}

function toMapFestival(f: Festival) {
  return {
    id: f.id, name: f.name, location: f.location, country: f.country, dates: f.dates,
    locationType: CATEGORY_TO_LOCTYPE[f.category] ?? 'urban',
    coordinates: getCoords(f),
  };
}

function toFestivalPageFestival(f: Festival) {
  return {
    ...f,
    passTypes: f.passTypes.map(pt => ({
      id: pt.id,
      name: pt.name,
      description: pt.description,
      lots: pt.ticketEntries.map(e => ({
        id: e.id,
        lotName: e.lotName,
        price: e.priceAmount != null
          ? `${e.currency}${e.priceAmount}`
          : e.priceRange
            ? `${e.currency}${e.priceRange.min}–${e.currency}${e.priceRange.max}`
            : 'TBA',
        opensAt: e.opensAt,
        opensTime: e.opensTime,
        state: (e.status === 'open_now' ? 'current'
          : e.status === 'opening_soon' ? 'upcoming'
          : e.status === 'sold_out' ? 'past'
          : 'unknown') as 'past' | 'current' | 'upcoming' | 'unknown',
        tierDescription: e.tierDescription,
        quota: e.quota,
      })),
    })),
  };
}

function toCompareFestival(f: Festival) {
  return { ...f, nextOpeningDate: undefined, nextOpeningTime: undefined, currentPrice: undefined };
}


import { BottomTabNavigation } from '../components/BottomTabNavigation';
import { HomePage } from '../components/HomePage';
import { FestivalPage } from '../components/FestivalPage';
import { CalendarView, CalendarEvent } from '../components/calendar';
import { SignInModal } from '../components/SignInModal';
import { AlertModal, AlertOptions } from '../components/AlertModal';
import { MapView } from '../components/MapView';
import { MySeason } from '../components/MySeason';
import { SharePlanModal } from '../components/SharePlanModal';
import { CompareDrawer } from '../components/CompareDrawer';
import { CompareStickyBar } from '../components/CompareStickyBar';

type View = 'home' | 'calendar' | 'festival' | 'map' | 'saved';
type SignInAction = 'save' | 'share' | 'alert';

export function MainDemo() {
  const [currentView, setCurrentView] = useState<View>('home');
  const [selectedFestival, setSelectedFestival] = useState<string | null>(null);
  const [alertSet, setAlertSet] = useState<Set<string>>(new Set());
  const [savedFestivals, setSavedFestivals] = useState<Set<string>>(new Set());
  const [festivalStatuses, setFestivalStatuses] = useState<Record<string, 'considering' | 'going'>>({});
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTargetFestival, setAlertTargetFestival] = useState<string | null>(null);
  const [signInAction, setSignInAction] = useState<SignInAction>('save');
  const [pendingAlertFestival, setPendingAlertFestival] = useState<string | null>(null);
  
  // Compare state
  const [compareSet, setCompareSet] = useState<Set<string>>(new Set());
  const [showCompareDrawer, setShowCompareDrawer] = useState(false);
  // Calendar events
  const calendarEvents: CalendarEvent[] = [
    {
      type: 'ticket_opening',
      data: {
        festivalId: '1',
        festivalName: 'Forró do Sol',
        location: 'Cascais',
        country: 'Portugal',
        opensAt: '2026-03-01',
        opensTime: '12:00 CET',
        price: 'From €120',
        lotName: '2nd Lot',
      },
    },
    {
      type: 'ticket_opening',
      data: {
        festivalId: '2',
        festivalName: 'Barcelona Forró Festival',
        location: 'Barcelona',
        country: 'Spain',
        opensAt: '2026-03-15',
        opensTime: '10:00 CET',
        price: 'From €165',
        lotName: 'Early Bird',
      },
    },
    {
      type: 'ticket_opening',
      data: {
        festivalId: '6',
        festivalName: 'Berlin Forró Weekend',
        location: 'Berlin',
        country: 'Germany',
        opensAt: '2026-04-10',
        opensTime: '18:00 CET',
        price: 'From €110',
        lotName: 'Early Bird',
      },
    },
    {
      type: 'ticket_opening',
      data: {
        festivalId: '1',
        festivalName: 'Forró do Sol',
        location: 'Cascais',
        country: 'Portugal',
        opensAt: '2026-04-20',
        opensTime: '10:00 CET',
        price: 'From €145',
        lotName: '3rd Lot',
      },
    },
    {
      type: 'ticket_opening',
      data: {
        festivalId: '1',
        festivalName: 'Forró do Sol',
        location: 'Cascais',
        country: 'Portugal',
        opensAt: '2026-05-15',
        opensTime: '10:00 CET',
        price: 'From €165',
        lotName: '4th Lot',
      },
    },
    {
      type: 'festival',
      data: {
        festivalId: '4',
        festivalName: 'Forró in the Garden',
        location: 'Amsterdam',
        country: 'Netherlands',
        startDate: '2026-05-16',
        endDate: '2026-05-18',
        image: 'https://images.unsplash.com/photo-1661264047307-4d692250a7ac?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
      },
    },
    {
      type: 'festival',
      data: {
        festivalId: '1',
        festivalName: 'Forró do Sol',
        location: 'Cascais',
        country: 'Portugal',
        startDate: '2026-06-20',
        endDate: '2026-06-23',
        image: 'https://images.unsplash.com/photo-1764377847860-9005502a4888?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
      },
    },
    {
      type: 'festival',
      data: {
        festivalId: '2',
        festivalName: 'Barcelona Forró Festival',
        location: 'Barcelona',
        country: 'Spain',
        startDate: '2026-07-11',
        endDate: '2026-07-14',
        image: 'https://images.unsplash.com/photo-1630509695722-5ccf54e2fc7a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
      },
    },
    {
      type: 'festival',
      data: {
        festivalId: '5',
        festivalName: 'Lisboa Forró Connection',
        location: 'Lisbon',
        country: 'Portugal',
        startDate: '2026-08-15',
        endDate: '2026-08-18',
        image: 'https://images.unsplash.com/photo-1588456439214-e2e90fb6c47c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
      },
    },
    {
      type: 'festival',
      data: {
        festivalId: '3',
        festivalName: 'Forró in the Alps',
        location: 'Chamonix',
        country: 'France',
        startDate: '2026-09-05',
        endDate: '2026-09-08',
        image: 'https://images.unsplash.com/photo-1763743882687-dde4488507df?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
      },
    },
    {
      type: 'festival',
      data: {
        festivalId: '6',
        festivalName: 'Berlin Forró Weekend',
        location: 'Berlin',
        country: 'Germany',
        startDate: '2026-10-04',
        endDate: '2026-10-06',
        image: 'https://images.unsplash.com/photo-1560930950-5cc20e80e392?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
      },
    },
  ];

  const handleNavigate = (view: 'home' | 'calendar' | 'map' | 'saved') => {
    setCurrentView(view);
    setSelectedFestival(null);
  };

  const handleFestivalClick = (festivalId: string) => {
    setSelectedFestival(festivalId);
    setCurrentView('festival');
  };

  const handleBackFromFestival = () => {
    setSelectedFestival(null);
    setCurrentView('home');
  };

  const handleSetAlert = (festivalId: string) => {
    if (!isSignedIn) {
      setPendingAlertFestival(festivalId);
      setSignInAction('alert');
      setShowSignInModal(true);
      return;
    }

    setAlertTargetFestival(festivalId);
    setShowAlertModal(true);
  };

  const handleAlertConfirm = (options: AlertOptions) => {
    if (alertTargetFestival) {
      setAlertSet(prev => {
        const newSet = new Set(prev);
        newSet.add(alertTargetFestival);
        return newSet;
      });
    }
    setShowAlertModal(false);
    setAlertTargetFestival(null);
  };

  const handleSaveFestival = (festivalId: string) => {
    // Removed sign-in requirement for demo purposes
    // if (!isSignedIn) {
    //   setSignInAction('save');
    //   setShowSignInModal(true);
    //   return;
    // }

    setSavedFestivals(prev => {
      const newSet = new Set(prev);
      if (newSet.has(festivalId)) {
        newSet.delete(festivalId);
        // Remove from compare set if unsaved
        setCompareSet(prevCompare => {
          const newCompare = new Set(prevCompare);
          newCompare.delete(festivalId);
          return newCompare;
        });
      } else {
        newSet.add(festivalId);
      }
      return newSet;
    });
  };

  const handleShareWishlist = () => {
    if (!isSignedIn) {
      setSignInAction('share');
      setShowSignInModal(true);
      return;
    }
    setShowShareModal(true);
  };

  const handleSubscribeAlerts = () => {
    if (!isSignedIn) {
      setSignInAction('alert');
      setShowSignInModal(true);
      return;
    }
  };

  const handleStatusChange = (festivalId: string, status: 'considering' | 'going') => {
    setFestivalStatuses(prev => ({
      ...prev,
      [festivalId]: status
    }));
  };

  const handleSignIn = () => {
    setIsSignedIn(true);
    setShowSignInModal(false);

    if (pendingAlertFestival) {
      setAlertTargetFestival(pendingAlertFestival);
      setShowAlertModal(true);
      setPendingAlertFestival(null);
    }
  };

  // Compare handlers
  const handleToggleCompare = (festivalId: string) => {
    setCompareSet(prev => {
      const newSet = new Set(prev);
      if (newSet.has(festivalId)) {
        newSet.delete(festivalId);
      } else if (newSet.size < 3) {
        newSet.add(festivalId);
      }
      return newSet;
    });
  };

  const handleClearCompare = () => {
    setCompareSet(new Set());
  };

  const handleOpenCompare = () => {
    setShowCompareDrawer(true);
  };

  const handleRemoveFromCompare = (festivalId: string) => {
    setCompareSet(prev => {
      const newSet = new Set(prev);
      newSet.delete(festivalId);
      return newSet;
    });
    if (compareSet.size <= 1) {
      setShowCompareDrawer(false);
    }
  };

  const selectedFestivalData = selectedFestival
    ? festivals.find(f => f.id === selectedFestival)
    : null;

  const alertTargetFestivalData = alertTargetFestival
    ? festivals.find(f => f.id === alertTargetFestival)
    : null;

  const savedFestivalData = festivals.filter(f => savedFestivals.has(f.id));
  
  const planFestivals = savedFestivalData.map(festival => {
    const dateMatch = festival.dates.match(/(\w+)\s+(\d+)-(\d+),\s+(\d+)/);
    let startDate = new Date(2026, 0, 1);
    let endDate = new Date(2026, 0, 1);
    
    if (dateMatch) {
      const [, month, startDay, endDay, year] = dateMatch;
      const monthIndex = new Date(`${month} 1, 2000`).getMonth();
      startDate = new Date(parseInt(year), monthIndex, parseInt(startDay));
      endDate = new Date(parseInt(year), monthIndex, parseInt(endDay));
    }
    
    return {
      ...festival,
      startDate,
      endDate,
      locationType: CATEGORY_TO_LOCTYPE[festival.category] ?? 'urban',
      savedAt: new Date(),
      status: festivalStatuses[festival.id] || ('considering' as const)
    };
  });

  const compareFestivals = festivals.filter(f => compareSet.has(f.id));

  // Show compare bar on calendar, saved, and festival views
  const showCompareBar = (currentView === 'calendar' || currentView === 'saved' || currentView === 'festival') && compareSet.size >= 2;

  return (
    <div className="min-h-screen bg-background pb-16 md:pb-0">
      {/* Navigation */}
      {currentView !== 'festival' && (
        <Navigation
          currentView={currentView as 'home' | 'calendar' | 'saved' | 'map'}
          onNavigate={handleNavigate}
          savedCount={savedFestivals.size}
        />
      )}

      {/* Content */}
      {currentView === 'home' && (
        <HomePage 
          festivals={festivals.map(f => ({
            ...toFestivalPageFestival(f),
            isSaved: savedFestivals.has(f.id),
            onSave: () => handleSaveFestival(f.id),
          }))}
          onFestivalClick={handleFestivalClick}
          onNavigateToCalendar={() => handleNavigate('calendar')}
          onNavigateToMap={() => handleNavigate('map')}
          onSetAlert={handleSetAlert}
          alertSet={alertSet}
        />
      )}

      {currentView === 'calendar' && (
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-12">
          <CalendarView
            events={calendarEvents}
            onEventClick={handleFestivalClick}
            onSetAlert={handleSetAlert}
            onSubscribeAlerts={handleSubscribeAlerts}
            isSignedIn={isSignedIn}
            compareSet={compareSet}
            onToggleCompare={handleToggleCompare}
          />
        </div>
      )}

      {currentView === 'festival' && selectedFestivalData && (
        <FestivalPage
          festival={toFestivalPageFestival(selectedFestivalData)}
          onBack={handleBackFromFestival}
          onFollow={() => handleSetAlert(selectedFestivalData.id)}
          isInCompare={compareSet.has(selectedFestivalData.id)}
          onToggleCompare={handleToggleCompare}
        />
      )}

      {currentView === 'map' && (
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-12">
          <div className="mb-6 md:mb-8">
            <div className="relative inline-block">
              <div
                className="absolute -left-1 -right-1 bottom-0.5 h-[3px] md:h-2.5 bg-[#FFD600] opacity-35 rounded-sm"
                style={{ transform: 'rotate(-0.3deg)' }}
              />
              <h1 className="text-2xl md:text-4xl font-bold text-foreground relative z-10">Festival Map</h1>
            </div>
            <p className="text-sm md:text-base text-muted-foreground mt-2">
              Explore festivals by location type. Tap pins to learn more.
            </p>
          </div>
          <MapView
            festivals={festivals.map(toMapFestival)}
            onFestivalClick={handleFestivalClick}
          />
        </div>
      )}

      {currentView === 'saved' && (
        <MySeason
          savedFestivals={planFestivals}
          onRemove={(festivalId) => {
            setSavedFestivals(prev => {
              const newSet = new Set(prev);
              newSet.delete(festivalId);
              return newSet;
            });
          }}
          onShareClick={handleShareWishlist}
          onExploreFestivals={() => handleNavigate('home')}
        />
      )}

      {/* Bottom Tab Navigation - Mobile only */}
      {currentView !== 'festival' && (
        <BottomTabNavigation
          currentView={currentView as 'home' | 'calendar' | 'saved' | 'map'}
          onNavigate={handleNavigate}
          savedCount={savedFestivals.size}
        />
      )}

      {/* Compare Sticky Bar */}
      {showCompareBar && (
        <CompareStickyBar
          count={compareSet.size}
          onCompare={handleOpenCompare}
          onClear={handleClearCompare}
        />
      )}

      {/* Compare Drawer */}
      <CompareDrawer
        isOpen={showCompareDrawer}
        onClose={() => setShowCompareDrawer(false)}
        festivals={compareFestivals.map(toCompareFestival)}
        onRemove={handleRemoveFromCompare}
        onFestivalClick={handleFestivalClick}
      />

      {/* Sign-in modal */}
      <SignInModal
        isOpen={showSignInModal}
        onClose={() => {
          setShowSignInModal(false);
          setPendingAlertFestival(null);
        }}
        onSignIn={handleSignIn}
        action={signInAction}
      />

      {/* Alert modal */}
      <AlertModal
        isOpen={showAlertModal}
        onClose={() => {
          setShowAlertModal(false);
          setAlertTargetFestival(null);
        }}
        festivalName={alertTargetFestivalData?.name || ''}
        onConfirm={handleAlertConfirm}
        isAlreadySet={alertTargetFestival ? alertSet.has(alertTargetFestival) : false}
      />

      {/* Share modal */}
      <SharePlanModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        hasAccount={isSignedIn}
      />
    </div>
  );
}