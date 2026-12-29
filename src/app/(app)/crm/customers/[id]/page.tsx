'use client';
import { use } from 'react';
import { CustomerDetail } from '@/components/crm/CustomerDetail';
export default function Page({params}:{params:Promise<{id:string}>}) {return <CustomerDetail id={use(params).id}/>;}
