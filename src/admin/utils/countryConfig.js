// src/admin/utils/countryConfig.js

export const countryConfigs = {
  UAE: {
    showUAE: true,
    showIndia: false,
    showVisa: true,
    showEmiratesID: true,
    showLabor: true,
    showNationality: true,
    showSkilledUnskilled: true,
    showPassport: true,
    showAadhaar: false,
    showVoterID: false,
    showDrivingLicense: false,
    showPANCard: false,
    passportRequired: true,
    identityDocuments: [],
    documents: {
      visa: true,
      labor_card: true,
      labor_contract: true,
      eid_1st_page: true,
      eid_2nd_page: true,
      passport_1st_page: true,
      passport_2nd_page: true,
      passport_outer_page: true,
      passport_id_page: true,
    },
    companyTypes: [
      { value: "llp", label: "LLP" },
      { value: "private_limited", label: "Private Limited (Pvt. Ltd.)" },
      { value: "proprietorship", label: "Proprietorship / Company" },
      { value: "freezone_llc", label: "Freezone LLC" },
      { value: "onshore_llc", label: "Onshore LLC" },
    ],
  },
  India: {
    showUAE: true,
    showIndia: false,
    showVisa: true,
    showEmiratesID: true,
    showLabor: true,
    showNationality: true,
    showSkilledUnskilled: true,
    showPassport: true,
    showAadhaar: false,
    showVoterID: false,
    showDrivingLicense: false,
    showPANCard: false,
    passportRequired: true,
    identityDocuments: [],
    documents: {
      visa: true,
      labor_card: true,
      labor_contract: true,
      eid_1st_page: true,
      eid_2nd_page: true,
      passport_1st_page: true,
      passport_2nd_page: true,
      passport_outer_page: true,
      passport_id_page: true,
      aadhaar: false,
      pan: false,
      voter_id: false,
      driving_license: false,
      passport_india: false,
    },
    companyTypes: [
      { value: "llp", label: "LLP" },
      { value: "private_limited", label: "Private Limited (Pvt. Ltd.)" },
      { value: "proprietorship", label: "Proprietorship / Company" },
      { value: "public_limited", label: "Public Limited (Ltd.)" },
      { value: "one_person_company", label: "One Person Company (OPC)" },
      { value: "partnership", label: "Partnership" },
    ],
  },
};

export const getCountryConfig = (country) => {
  return countryConfigs[country] || countryConfigs.UAE;
};

export const INDIA_EMPLOYEE_TYPES = ["Indian", "Nepali", "Bangladeshi", "Pakistani", "Sri Lankan", "Other"];
export const UAE_EMPLOYEE_TYPES = ["Indian", "Nepali", "Bangladeshi", "Pakistani", "Sri Lankan", "Filipino", "Other"];

export const INDIA_MARITAL_STATUS = ["Single", "Married", "Divorced", "Widowed"];
export const UAE_MARITAL_STATUS = ["Single", "Married", "Divorced", "Widowed"];