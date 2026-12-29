'use client';
import { use } from 'react';
import { CrmPage } from '@/components/crm/Crm';
export default function Page({params}:{params:Promise<{feature:string}>}) {return <CrmPage feature={use(params).feature}/>;}
