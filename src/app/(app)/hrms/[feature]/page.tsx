'use client';
import { use } from 'react';
import { Operations, HrReports } from '@/components/operations/Operations';
export default function Page({params}:{params:Promise<{feature:string}>}) {const {feature}=use(params);return feature==='reports'?<HrReports/>:<Operations feature={feature}/>;}
