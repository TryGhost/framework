import customQuery = require('../');
import { expectTypeOf } from 'vitest';

type Bookshelf = Parameters<typeof customQuery>[0];
type ProtoProps = Parameters<Bookshelf['Model']['extend']>[0];

expectTypeOf(customQuery).returns.toEqualTypeOf<void>();
expectTypeOf<ProtoProps['customQuery']>().toEqualTypeOf<(qb: unknown, options?: unknown) => void>();
expectTypeOf<ProtoProps['applyCustomQuery']>().toEqualTypeOf<(options?: unknown) => void>();

// A model that overrides customQuery with narrower parameters, as Ghost's models do.
const ParentModel = {
    extend(protoProps: ProtoProps) {
        expectTypeOf(protoProps).toEqualTypeOf<ProtoProps>();
        return ParentModel;
    },
};
customQuery({ Model: ParentModel });

const overridden: ProtoProps = {
    customQuery(qb: { where(column: string): void }, options: { filter: string }) {
        qb.where(options.filter);
    },
    applyCustomQuery() {},
};
expectTypeOf(overridden).toEqualTypeOf<ProtoProps>();

// @ts-expect-error the plugin needs a Bookshelf instance with a Model to extend
customQuery({});
