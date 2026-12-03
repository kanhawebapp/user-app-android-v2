export interface CreateHealingEnquiryInput {
  name: string;
  phone: string;
  dob: string;
  gender: string;
  concern: string;
  tag: string;
}

export interface HealingEnquiry {
  id: string;
  name: string;
  phone: string;
  tag: string;
  createdAt: string;
  __typename?: string;
}

export interface CreateHealingEnquiryResponse {
  createHealingEnquiry: HealingEnquiry;
}
