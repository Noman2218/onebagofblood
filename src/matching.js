import { AREAS } from './constants';

// recipient group -> kin donor groups se blood le sakta hai
export const CAN_RECEIVE_FROM = {
  'A+': ['A+', 'A-', 'O+', 'O-'], 'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'], 'B-': ['B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'], 'O-': ['O-'],
};

const GAP_DAYS = 90;

export function isEligible(lastDonated) {
  if (!lastDonated) return true;
  return (Date.now() - new Date(lastDonated).getTime()) / 86400000 >= GAP_DAYS;
}

function areaScore(donorArea, patientArea) {
  if (donorArea === patientArea) return 3; // same area
  if (AREAS[donorArea] === AREAS[patientArea]) return 2; // same zone
  return 1; // baqi Karachi
}

export function rankDonors(donors, group, area) {
  const allowed = CAN_RECEIVE_FROM[group] || [];
  return donors
    .filter((d) => allowed.includes(d.bloodGroup) && isEligible(d.lastDonated))
    .map((d) => ({
      ...d,
      exact: d.bloodGroup === group,
      score: areaScore(d.area, area) * 10 + (d.bloodGroup === group ? 5 : 0),
    }))
    .sort((a, b) => b.score - a.score);
}
