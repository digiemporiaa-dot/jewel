import { describe, it, expect } from 'vitest';
import { parsePincodeResponse } from '@/lib/address/pincode';

// Shape of https://api.postalpincode.in/pincode/<pin>
const ok = (district: string, state: string) => [{
  Message: 'Number of pincode(s) found:2',
  Status: 'Success',
  PostOffice: [
    { Name: 'Bahadurgarh', BranchType: 'Sub Post Office', District: district, Block: 'Bahadurgarh', State: state, Country: 'India', Pincode: '124507' },
    { Name: 'Bahadurgarh City', BranchType: 'Branch Post Office', District: district, State: state, Country: 'India', Pincode: '124507' },
  ],
}];

describe('pincode autofill', () => {
  it('returns the district and the state in the dropdown spelling', () => {
    expect(parsePincodeResponse(ok('Jhajjar', 'Haryana'))).toEqual({ city: 'Jhajjar', state: 'Haryana' });
  });

  it('maps variant state names onto the GST list', () => {
    expect(parsePincodeResponse(ok('Central Delhi', 'NCT of Delhi'))?.state).toBe('Delhi');
    expect(parsePincodeResponse(ok('Puri', 'Orissa'))?.state).toBe('Odisha');
  });

  it('leaves the state empty rather than guessing when it cannot be matched', () => {
    expect(parsePincodeResponse(ok('Somewhere', 'Atlantis'))).toEqual({ city: 'Somewhere', state: null });
  });

  it('returns null for unknown pincodes and malformed bodies', () => {
    expect(parsePincodeResponse([{ Message: 'No records found', Status: 'Error', PostOffice: null }])).toBeNull();
    expect(parsePincodeResponse({})).toBeNull();
    expect(parsePincodeResponse(null)).toBeNull();
    expect(parsePincodeResponse([])).toBeNull();
  });
});
