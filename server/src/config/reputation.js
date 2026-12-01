export const reputationPolicy = {
  version: '2026-12-v1',
  scores: [
    { id: 'spot', label: 'Published spot introduction', points: 10, description: 'Introduce a canonical place with a description and a photo.' },
    { id: 'experience', label: 'Published experience', points: 5, description: 'Share your own illustrated experience at a place.' },
    { id: 'photo', label: 'Published photo contribution', points: 2, description: 'A photo in an eligible introduction or experience, up to two per post.' },
    { id: 'helpful', label: 'Helpful vote received', points: 2, description: 'Another explorer found your contribution helpful.' },
    { id: 'confirmed_visit', label: 'First location-confirmed visit', points: 5, description: 'Your first foreground location check-in at each distinct place.' },
  ],
  limits: { contributionPostsPerDay: 3, photosPerPost: 2, helpfulVotesPerVoterAuthorPerDay: 3, helpfulVotesReceivedPerDay: 20, confirmedVisitRewardsPerSpot: 1 },
  ranks: [
    { title: 'Newcomer', minScore: 0 }, { title: 'Contributor', minScore: 25 }, { title: 'Explorer', minScore: 100 },
    { title: 'Local Guide', minScore: 250 }, { title: 'Trusted Guide', minScore: 750 },
  ],
  badges: [
    { id: 'hidden-gem-hunter', title: 'Hidden Gem Hunter', description: 'Contribute to or confirm visits at 3 different places.' },
    { id: 'food-explorer', title: 'Food Explorer', description: 'Contribute to or confirm visits at 3 different food and drink places.' },
    { id: 'nature-lover', title: 'Nature Lover', description: 'Contribute to or confirm visits at 3 different nature places.' },
    { id: 'community-favourite', title: 'Community Favourite', description: 'Receive 10 credited helpful votes from at least 3 different explorers.' },
    { id: 'photography-enthusiast', title: 'Photography Enthusiast', description: 'Keep 6 credited photos in published contributions.' },
  ],
  checkIn: { maxAgeSeconds: 120, maxFutureSeconds: 15, maxAccuracyMeters: 100, maxDistanceMeters: 150 },
  notes: [
    'Published contributions have not necessarily been independently reviewed. Reputation is a contribution record, not a trust guarantee.',
    'Likes and follower counts never award reputation points.',
    'Daily limits use UTC. Deleted contributions still consume their original daily allowance.',
    'Removing a post or helpful vote reverses its points. Re-adding a vote restores the same award instead of creating another.',
    'A location check-in is a useful signal, not absolute proof. Raw check-in coordinates are never stored.',
    'Existing posts are not retroactively awarded publication points. Only new eligible actions create events.',
  ],
};
export const pointsFor = (kind) => reputationPolicy.scores.find((item) => item.id === kind)?.points || 0;
