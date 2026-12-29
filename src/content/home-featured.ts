import type { CityId } from '../lib/city.ts'

export type HomeFeaturedPhoto = {
  src: string
  src720: string
  srcSet?: string
  placeId?: string
  placeName?: string
  alt?: string
}

export type HomeFeaturedGuide = {
  slug: string
  title: string
  count: number
  photo: HomeFeaturedPhoto | null
}

export const HOME_FEATURED: Record<CityId, HomeFeaturedGuide[]> = {
  "seattle": [
    {
      "slug": "pike-place",
      "title": "Pike Place Market Essentials",
      "count": 22,
      "photo": {
        "alt": "Pike Place Market sign at sunset",
        "src": "/photos/guide-pike-place.400.webp?v=2",
        "src720": "/photos/guide-pike-place.720.webp?v=2",
        "srcSet": "/photos/guide-pike-place.400.webp?v=2 400w, /photos/guide-pike-place.720.webp?v=2 720w, /photos/guide-pike-place.960.webp?v=2 960w, /photos/guide-pike-place.1200.webp?v=2 1200w, /photos/guide-pike-place.1600.webp?v=2 1600w, /photos/guide-pike-place.2400.webp?v=2 2400w"
      }
    },
    {
      "slug": "best-bakeries",
      "title": "Best Bakeries & Pastry",
      "count": 25,
      "photo": {
        "placeId": "le-panier",
        "placeName": "Le Panier",
        "src": "/photos/le-panier.400.webp",
        "src720": "/photos/le-panier.720.webp"
      }
    },
    {
      "slug": "best-pizza",
      "title": "Best Pizza in Seattle",
      "count": 20,
      "photo": {
        "placeId": "alibi-room",
        "placeName": "Alibi Room",
        "src": "/photos/alibi-room-gusto-1.400.webp",
        "src720": "/photos/alibi-room-gusto-1.720.webp"
      }
    },
    {
      "slug": "late-night",
      "title": "Late-Night Eats",
      "count": 7,
      "photo": {
        "placeId": "von-s-1000spirits",
        "placeName": "Von's 1000Spirits",
        "src": "/photos/von-s-1000spirits-gusto-1.400.webp",
        "src720": "/photos/von-s-1000spirits-gusto-1.720.webp"
      }
    },
    {
      "slug": "cocktail-bars",
      "title": "Best Cocktail Bars",
      "count": 20,
      "photo": {
        "alt": "Old Fashioned cocktail garnished with a cherry and orange peel",
        "src": "/photos/guide-cocktail-bars.400.webp",
        "src720": "/photos/guide-cocktail-bars.720.webp"
      }
    },
    {
      "slug": "classics",
      "title": "Seattle Classics & Institutions",
      "count": 15,
      "photo": {
        "placeId": "canlis",
        "placeName": "Canlis",
        "src": "/photos/canlis.400.webp",
        "src720": ""
      }
    }
  ],
  "eastside": [
    {
      "slug": "best-of-bellevue",
      "title": "Best of Bellevue",
      "count": 7,
      "photo": {
        "placeId": "ascend-prime-steak-and-sushi",
        "placeName": "Ascend Prime Steak & Sushi",
        "src": "/photos/ascend-prime-steak-and-sushi-gusto-1.400.webp",
        "src720": "/photos/ascend-prime-steak-and-sushi-gusto-1.720.webp"
      }
    },
    {
      "slug": "bellevue",
      "title": "Bellevue Essentials",
      "count": 17,
      "photo": {
        "placeId": "ascend-prime-steak-and-sushi",
        "placeName": "Ascend Prime Steak & Sushi",
        "src": "/photos/ascend-prime-steak-and-sushi-gusto-1.400.webp",
        "src720": "/photos/ascend-prime-steak-and-sushi-gusto-1.720.webp"
      }
    },
    {
      "slug": "kirkland",
      "title": "Best of Kirkland",
      "count": 12,
      "photo": {
        "placeId": "deru-market",
        "placeName": "Deru Market",
        "src": "/photos/deru-market-gusto-1.400.webp",
        "src720": "/photos/deru-market-gusto-1.720.webp"
      }
    },
    {
      "slug": "best-breakfast-on-the-east-side",
      "title": "Best Breakfast on the Eastside",
      "count": 12,
      "photo": {
        "placeId": "village-square-cafe",
        "placeName": "Village Square Cafe",
        "src": "/photos/village-square-cafe-gusto-1.400.webp",
        "src720": "/photos/village-square-cafe-gusto-1.720.webp"
      }
    },
    {
      "slug": "eastside-drinks",
      "title": "Drinks on the Eastside",
      "count": 12,
      "photo": {
        "placeId": "woodblock",
        "placeName": "Woodblock",
        "src": "/photos/woodblock-gusto-1.400.webp",
        "src720": "/photos/woodblock-gusto-1.720.webp"
      }
    }
  ],
  "bainbridge": [],
  "la": [
    {
      "slug": "west-hollywood",
      "title": "West Hollywood",
      "count": 18,
      "photo": {
        "placeId": "sushi-fumi",
        "placeName": "Sushi Fumi",
        "src": "/photos/sushi-fumi.400.webp",
        "src720": "/photos/sushi-fumi.720.webp"
      }
    },
    {
      "slug": "beverly-grove",
      "title": "Beverly Grove",
      "count": 5,
      "photo": {
        "placeId": "the-ivy",
        "placeName": "The Ivy",
        "src": "/photos/the-ivy.400.webp",
        "src720": "/photos/the-ivy.720.webp"
      }
    },
    {
      "slug": "la-sushi",
      "title": "Sushi and Japanese",
      "count": 6,
      "photo": {
        "placeId": "sushi-fumi",
        "placeName": "Sushi Fumi",
        "src": "/photos/sushi-fumi.400.webp",
        "src720": "/photos/sushi-fumi.720.webp"
      }
    },
    {
      "slug": "downtown-la",
      "title": "Downtown",
      "count": 14,
      "photo": {
        "placeId": "bestia",
        "placeName": "Bestia",
        "src": "/photos/bestia-v2.400.webp",
        "src720": "/photos/bestia-v2.720.webp"
      }
    },
    {
      "slug": "hollywood",
      "title": "Hollywood",
      "count": 9,
      "photo": {
        "placeId": "the-musso-frank-grill",
        "placeName": "The Musso & Frank Grill",
        "src": "/photos/the-musso-frank-grill.400.webp",
        "src720": "/photos/the-musso-frank-grill.720.webp"
      }
    },
    {
      "slug": "la-italian",
      "title": "Italian and pizza",
      "count": 11,
      "photo": {
        "placeId": "bestia",
        "placeName": "Bestia",
        "src": "/photos/bestia-v2.400.webp",
        "src720": "/photos/bestia-v2.720.webp"
      }
    }
  ],
  "santamonica": [
    {
      "slug": "santa-monica",
      "title": "Santa Monica",
      "count": 22,
      "photo": {
        "placeId": "blue-plate-taco",
        "placeName": "Blue Plate Taco",
        "src": "/photos/blue-plate-taco.400.webp",
        "src720": "/photos/blue-plate-taco.720.webp"
      }
    },
    {
      "slug": "venice",
      "title": "Venice",
      "count": 11,
      "photo": null
    }
  ],
  "beverlyhills": [
    {
      "slug": "beverly-hills",
      "title": "Beverly Hills",
      "count": 14,
      "photo": {
        "placeId": "spago",
        "placeName": "Spago",
        "src": "/photos/spago-gusto-1.400.webp",
        "src720": "/photos/spago-gusto-1.720.webp"
      }
    }
  ],
  "malibu": [
    {
      "slug": "malibu",
      "title": "Malibu",
      "count": 6,
      "photo": null
    }
  ],
  "sf": [
    {
      "slug": "sf-mission-district",
      "title": "Mission District",
      "count": 14,
      "photo": {
        "placeId": "la-taqueria",
        "placeName": "La Taqueria",
        "src": "/photos/la-taqueria.400.webp",
        "src720": "/photos/la-taqueria.720.webp"
      }
    },
    {
      "slug": "sf-north-beach",
      "title": "North Beach",
      "count": 4,
      "photo": {
        "placeId": "original-joe-s",
        "placeName": "Original Joe's",
        "src": "/photos/original-joe-s.400.webp",
        "src720": "/photos/original-joe-s.720.webp"
      }
    },
    {
      "slug": "sf-italian",
      "title": "Italian",
      "count": 8,
      "photo": {
        "placeId": "cafe-zoetrope",
        "placeName": "Cafe Zoetrope",
        "src": "/photos/cafe-zoetrope.400.webp",
        "src720": "/photos/cafe-zoetrope.720.webp"
      }
    },
    {
      "slug": "sf-seafood",
      "title": "Seafood",
      "count": 4,
      "photo": {
        "placeId": "fog-harbor-fish-house",
        "placeName": "Fog Harbor Fish House",
        "src": "/photos/fog-harbor-fish-house.400.webp",
        "src720": "/photos/fog-harbor-fish-house.720.webp"
      }
    },
    {
      "slug": "sf-embarcadero",
      "title": "Embarcadero",
      "count": 9,
      "photo": {
        "placeId": "angler",
        "placeName": "Angler",
        "src": "/photos/angler.400.webp",
        "src720": "/photos/angler.720.webp"
      }
    },
    {
      "slug": "sf-new-american",
      "title": "New American",
      "count": 11,
      "photo": {
        "placeId": "rich-table",
        "placeName": "Rich Table",
        "src": "/photos/rich-table.400.webp",
        "src720": "/photos/rich-table.720.webp"
      }
    }
  ],
  "eastbay": [
    {
      "slug": "east-bay",
      "title": "East Bay",
      "count": 4,
      "photo": null
    }
  ],
  "peninsula": [
    {
      "slug": "peninsula",
      "title": "Peninsula",
      "count": 9,
      "photo": {
        "placeId": "ramen-nagi",
        "placeName": "Ramen Nagi",
        "src": "/photos/ramen-nagi.400.webp",
        "src720": "/photos/ramen-nagi.720.webp"
      }
    }
  ],
  "northbay": [
    {
      "slug": "north-bay",
      "title": "North Bay",
      "count": 6,
      "photo": null
    }
  ],
  "vancouver": [
    {
      "slug": "van-granville-island-public-market",
      "title": "Granville Island Public Market",
      "count": 5,
      "photo": null
    },
    {
      "slug": "van-downtown",
      "title": "Downtown",
      "count": 30,
      "photo": {
        "placeId": "italian-kitchen",
        "placeName": "Italian Kitchen",
        "src": "/photos/italian-kitchen.400.webp",
        "src720": "/photos/italian-kitchen.720.webp"
      }
    },
    {
      "slug": "van-coal-harbour",
      "title": "Coal Harbour",
      "count": 14,
      "photo": {
        "placeId": "cactus-club-cafe",
        "placeName": "Cactus Club Cafe",
        "src": "/photos/cactus-club-cafe-gusto-1.400.webp",
        "src720": "/photos/cactus-club-cafe-gusto-1.720.webp"
      }
    },
    {
      "slug": "van-seafood",
      "title": "Seafood",
      "count": 12,
      "photo": null
    },
    {
      "slug": "van-italian",
      "title": "Italian",
      "count": 10,
      "photo": {
        "placeId": "italian-kitchen",
        "placeName": "Italian Kitchen",
        "src": "/photos/italian-kitchen.400.webp",
        "src720": "/photos/italian-kitchen.720.webp"
      }
    },
    {
      "slug": "van-japanese",
      "title": "Japanese",
      "count": 10,
      "photo": {
        "placeId": "sushi-hil",
        "placeName": "Sushi Hil",
        "src": "/photos/sushi-hil.400.webp",
        "src720": "/photos/sushi-hil.720.webp"
      }
    }
  ],
  "portland": [
    {
      "slug": "pdx-downtown",
      "title": "Downtown",
      "count": 7,
      "photo": {
        "placeId": "jake-s-grill",
        "placeName": "Jake's Grill",
        "src": "/photos/jake-s-grill.400.webp",
        "src720": "/photos/jake-s-grill.720.webp"
      }
    },
    {
      "slug": "pdx-pearl-district",
      "title": "Pearl District",
      "count": 5,
      "photo": {
        "placeId": "deschutes-brewery",
        "placeName": "Deschutes Brewery",
        "src": "/photos/deschutes-brewery.400.webp",
        "src720": "/photos/deschutes-brewery.720.webp"
      }
    },
    {
      "slug": "pdx-new-american",
      "title": "New American",
      "count": 6,
      "photo": null
    },
    {
      "slug": "pdx-pizza",
      "title": "Pizza",
      "count": 4,
      "photo": null
    },
    {
      "slug": "pdx-health-food",
      "title": "Health food",
      "count": 4,
      "photo": null
    }
  ],
  "nyc": [
    {
      "slug": "nyc-tribeca",
      "title": "Tribeca",
      "count": 37,
      "photo": null
    },
    {
      "slug": "nyc-west-village",
      "title": "West Village",
      "count": 17,
      "photo": {
        "placeId": "magnolia-bakery-nyc",
        "placeName": "Magnolia Bakery",
        "src": "/photos/magnolia-bakery-nyc.400.webp",
        "src720": "/photos/magnolia-bakery-nyc.720.webp"
      }
    },
    {
      "slug": "nyc-soho",
      "title": "SoHo",
      "count": 17,
      "photo": {
        "placeId": "fanelli-cafe",
        "placeName": "Fanelli Cafe",
        "src": "/photos/fanelli-cafe.400.webp",
        "src720": "/photos/fanelli-cafe.720.webp"
      }
    },
    {
      "slug": "nyc-italian",
      "title": "Italian",
      "count": 27,
      "photo": {
        "placeId": "via-carota",
        "placeName": "Via Carota",
        "src": "/photos/via-carota.400.webp",
        "src720": "/photos/via-carota.720.webp"
      }
    },
    {
      "slug": "nyc-french",
      "title": "French",
      "count": 23,
      "photo": {
        "placeId": "le-bernardin",
        "placeName": "Le Bernardin",
        "src": "/photos/le-bernardin.400.webp",
        "src720": "/photos/le-bernardin.720.webp"
      }
    },
    {
      "slug": "nyc-steak",
      "title": "Steak",
      "count": 13,
      "photo": {
        "placeId": "smith-wollensky",
        "placeName": "Smith & Wollensky",
        "src": "/photos/smith-wollensky.400.webp",
        "src720": "/photos/smith-wollensky.720.webp"
      }
    }
  ],
  "denver": [
    {
      "slug": "den-boulder",
      "title": "Boulder",
      "count": 19,
      "photo": null
    },
    {
      "slug": "den-denver",
      "title": "Denver",
      "count": 28,
      "photo": null
    },
    {
      "slug": "den-downtown-boulder",
      "title": "Downtown Boulder",
      "count": 15,
      "photo": null
    },
    {
      "slug": "den-cherry-creek",
      "title": "Cherry Creek",
      "count": 8,
      "photo": null
    },
    {
      "slug": "den-highland",
      "title": "Highland",
      "count": 6,
      "photo": null
    },
    {
      "slug": "den-new-american",
      "title": "New American",
      "count": 8,
      "photo": null
    }
  ],
  "chicago": [
    {
      "slug": "chi-river-north",
      "title": "River North",
      "count": 32,
      "photo": null
    },
    {
      "slug": "chi-west-loop",
      "title": "West Loop",
      "count": 18,
      "photo": null
    },
    {
      "slug": "chi-fulton-market",
      "title": "Fulton Market",
      "count": 11,
      "photo": null
    },
    {
      "slug": "chi-the-loop",
      "title": "The Loop",
      "count": 11,
      "photo": null
    },
    {
      "slug": "chi-cocktails-bars",
      "title": "Cocktails & Bars",
      "count": 23,
      "photo": null
    },
    {
      "slug": "chi-new-american",
      "title": "New American",
      "count": 17,
      "photo": null
    }
  ],
  "nashville": [
    {
      "slug": "nash-downtown",
      "title": "Downtown",
      "count": 7,
      "photo": null
    },
    {
      "slug": "nash-new-american",
      "title": "New American",
      "count": 4,
      "photo": null
    },
    {
      "slug": "nash-southern-hot-chicken",
      "title": "Southern & Hot Chicken",
      "count": 4,
      "photo": null
    }
  ],
  "boston": [
    {
      "slug": "bos-back-bay-south-end",
      "title": "Back Bay & South End",
      "count": 30,
      "photo": null
    },
    {
      "slug": "bos-north-end",
      "title": "North End",
      "count": 17,
      "photo": null
    },
    {
      "slug": "bos-downtown-beacon-hill",
      "title": "Downtown & Beacon Hill",
      "count": 24,
      "photo": null
    },
    {
      "slug": "bos-seaport",
      "title": "Seaport",
      "count": 7,
      "photo": null
    },
    {
      "slug": "bos-cocktails-bars",
      "title": "Cocktails & Bars",
      "count": 17,
      "photo": null
    },
    {
      "slug": "bos-italian",
      "title": "Italian",
      "count": 18,
      "photo": null
    }
  ],
  "cambridge": [
    {
      "slug": "bos-cambridge-somerville",
      "title": "Cambridge & Somerville",
      "count": 6,
      "photo": null
    }
  ],
  "pullman": [
    {
      "slug": "pul-game-day",
      "title": "Game day in Pullman",
      "count": 13,
      "photo": null
    },
    {
      "slug": "pul-cafe",
      "title": "Cafe",
      "count": 4,
      "photo": null
    }
  ],
  "moscow": [
    {
      "slug": "best-of-moscow-id",
      "title": "Best of Moscow, ID",
      "count": 15,
      "photo": null
    }
  ],
  "sandiego": [
    {
      "slug": "sd-little-italy",
      "title": "Little Italy",
      "count": 7,
      "photo": null
    },
    {
      "slug": "sd-coronado",
      "title": "Coronado",
      "count": 5,
      "photo": null
    },
    {
      "slug": "sd-la-jolla",
      "title": "La Jolla",
      "count": 5,
      "photo": null
    },
    {
      "slug": "sd-seafood",
      "title": "Seafood",
      "count": 4,
      "photo": null
    },
    {
      "slug": "sd-mexican",
      "title": "Mexican",
      "count": 12,
      "photo": null
    },
    {
      "slug": "sd-north-park",
      "title": "North Park",
      "count": 5,
      "photo": null
    }
  ]
}
