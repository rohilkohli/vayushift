/** Searching for any place in the world. (Hindi) */
import type { places as enPlaces } from "../en/places";

export const places: typeof enPlaces = {
  searchPlace: "स्थान खोजें",
  searchTitle: "कोई स्थान चुनें",
  searchHint: "दुनिया का कोई भी शहर, कस्बा या मोहल्ला, या 19.07, 72.88 जैसे निर्देशांक।",
  searchLabel: "स्थान या निर्देशांक",
  searchPlaceholder: "जैसे पुणे, लागोस, लंदन",
  searchButton: "खोजें",
  searching: "खोज रहे हैं…",
  searchClose: "बंद करें",
  searchTooShort: "कम से कम 2 अक्षर लिखें।",
  searchFound: (n) => `${n} स्थान मिले। एक चुनें।`,
  searchNone: "कोई स्थान नहीं मिला। किसी बड़े शहर को आज़माएँ, या 19.07, 72.88 जैसे निर्देशांक लिखें।",
  searchUnavailable: "स्थान खोज अभी उपलब्ध नहीं है। आप फिर भी 19.07, 72.88 जैसे निर्देशांक लिख सकते हैं।",
  searchResults: "मिलते-जुलते स्थान",
};
